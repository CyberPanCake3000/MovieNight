import { fileURLToPath } from 'node:url';
import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  aws_budgets as budgets,
  aws_cloudfront as cloudfront,
  aws_cloudfront_origins as origins,
  aws_ec2 as ec2,
  aws_ecr_assets as ecrAssets,
  aws_ecs as ecs,
  aws_elasticloadbalancingv2 as elb,
  aws_logs as logs,
  aws_rds as rds,
  aws_s3 as s3,
  aws_s3_deployment as s3deploy,
  aws_secretsmanager as secrets,
  type StackProps,
} from 'aws-cdk-lib';
import type { Construct } from 'constructs';

const API_PORT = 4000;
const DB_NAME = 'movienight';
const MONTHLY_BUDGET_USD = 60;

interface MovieNightStackProps extends StackProps {
  repoRoot: string;
  webDistPath: string;
  budgetEmail?: string;
}

function functionCode(name: string): cloudfront.FunctionCode {
  return cloudfront.FunctionCode.fromFile({
    filePath: fileURLToPath(new URL(`../functions/${name}.js`, import.meta.url)),
  });
}

export class MovieNightStack extends Stack {
  constructor(scope: Construct, id: string, props: MovieNightStackProps) {
    super(scope, id, props);

    const vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: 'public', subnetType: ec2.SubnetType.PUBLIC },
        { name: 'isolated', subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      ],
    });

    const database = this.createDatabase(vpc);
    const { service, loadBalancer } = this.createApi(vpc, database, props.repoRoot);
    database.connections.allowDefaultPortFrom(service, 'API to Postgres');
    const distribution = this.createWebsite(loadBalancer, props.webDistPath);
    if (props.budgetEmail) this.createBudget(props.budgetEmail);

    new CfnOutput(this, 'SiteUrl', { value: `https://${distribution.distributionDomainName}` });
  }

  private createDatabase(vpc: ec2.Vpc): rds.DatabaseInstance {
    return new rds.DatabaseInstance(this, 'Database', {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_17 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      publiclyAccessible: false,
      databaseName: DB_NAME,
      credentials: rds.Credentials.fromGeneratedSecret('movienight'),
      allocatedStorage: 20,
      storageType: rds.StorageType.GP3,
      storageEncrypted: true,
      backupRetention: Duration.days(1),
      removalPolicy: RemovalPolicy.DESTROY,
      deletionProtection: false,
    });
  }

  private createApi(vpc: ec2.Vpc, database: rds.DatabaseInstance, repoRoot: string) {
    if (!database.secret) throw new Error('database credentials are missing');

    const appSecret = new secrets.Secret(this, 'AppSecret', {
      description: 'Movie Night: TMDB token and the password of the demo users',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ TMDB_READ_TOKEN: '' }),
        generateStringKey: 'DEMO_PASSWORD',
        excludePunctuation: true,
        passwordLength: 16,
      },
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const cluster = new ecs.Cluster(this, 'Cluster', { vpc });
    const task = new ecs.FargateTaskDefinition(this, 'ApiTask', {
      cpu: 256,
      memoryLimitMiB: 512,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.ARM64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });
    task.addContainer('api', {
      image: ecs.ContainerImage.fromAsset(repoRoot, {
        file: 'apps/api/Dockerfile',
        platform: ecrAssets.Platform.LINUX_ARM64,
        exclude: ['infra/lib', 'infra/bin', 'infra/functions', 'apps/web/src', 'README.md'],
      }),
      portMappings: [{ containerPort: API_PORT }],
      environment: {
        PORT: String(API_PORT),
        DB_HOST: database.dbInstanceEndpointAddress,
        DB_PORT: database.dbInstanceEndpointPort,
        DB_NAME,
        TRUSTED_PROXY_HOPS: '2',
      },
      secrets: {
        DB_USER: ecs.Secret.fromSecretsManager(database.secret, 'username'),
        DB_PASSWORD: ecs.Secret.fromSecretsManager(database.secret, 'password'),
        TMDB_READ_TOKEN: ecs.Secret.fromSecretsManager(appSecret, 'TMDB_READ_TOKEN'),
        DEMO_PASSWORD: ecs.Secret.fromSecretsManager(appSecret, 'DEMO_PASSWORD'),
      },
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'api',
        logGroup: new logs.LogGroup(this, 'ApiLogs', {
          retention: logs.RetentionDays.TWO_WEEKS,
          removalPolicy: RemovalPolicy.DESTROY,
        }),
      }),
    });

    const service = new ecs.FargateService(this, 'ApiService', {
      cluster,
      taskDefinition: task,
      desiredCount: 1,
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      circuitBreaker: { rollback: true },
      assignPublicIp: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      healthCheckGracePeriod: Duration.minutes(2),
    });

    const loadBalancer = new elb.ApplicationLoadBalancer(this, 'LoadBalancer', {
      vpc,
      internetFacing: false,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
    });
    const listener = loadBalancer.addListener('Http', { port: 80, open: false });
    listener.connections.allowDefaultPortFrom(
      ec2.Peer.ipv4(vpc.vpcCidrBlock),
      'CloudFront VPC origin',
    );
    listener.addTargets('Api', {
      port: API_PORT,
      protocol: elb.ApplicationProtocol.HTTP,
      targets: [service],
      deregistrationDelay: Duration.seconds(15),
      healthCheck: { path: '/health', interval: Duration.seconds(15), healthyThresholdCount: 2 },
    });

    new CfnOutput(this, 'ClusterName', { value: cluster.clusterName });
    new CfnOutput(this, 'ServiceName', { value: service.serviceName });
    new CfnOutput(this, 'TaskDefinitionArn', { value: task.taskDefinitionArn });
    new CfnOutput(this, 'TaskSubnets', {
      value: vpc.publicSubnets.map((subnet) => subnet.subnetId).join(','),
    });
    new CfnOutput(this, 'TaskSecurityGroup', {
      value: service.connections.securityGroups.map((group) => group.securityGroupId).join(','),
    });
    new CfnOutput(this, 'AppSecretName', { value: appSecret.secretName });

    return { service, loadBalancer };
  }

  private createWebsite(
    loadBalancer: elb.ApplicationLoadBalancer,
    webDistPath: string,
  ): cloudfront.Distribution {
    const bucket = new s3.Bucket(this, 'WebBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const distribution = new cloudfront.Distribution(this, 'Website', {
      comment: 'Movie Night',
      defaultRootObject: 'index.html',
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
        functionAssociations: [
          {
            eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
            function: new cloudfront.Function(this, 'SinglePageApp', {
              code: functionCode('single-page-app'),
              runtime: cloudfront.FunctionRuntime.JS_2_0,
            }),
          },
        ],
      },
      additionalBehaviors: {
        '/api/*': {
          origin: origins.VpcOrigin.withApplicationLoadBalancer(loadBalancer, {
            protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
          }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
          functionAssociations: [
            {
              eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
              function: new cloudfront.Function(this, 'StripApiPrefix', {
                code: functionCode('strip-api-prefix'),
                runtime: cloudfront.FunctionRuntime.JS_2_0,
              }),
            },
          ],
        },
      },
    });

    const assets = new s3deploy.BucketDeployment(this, 'WebAssets', {
      sources: [s3deploy.Source.asset(webDistPath, { exclude: ['index.html'] })],
      destinationBucket: bucket,
      prune: false,
      cacheControl: [s3deploy.CacheControl.fromString('public, max-age=31536000, immutable')],
    });
    const page = new s3deploy.BucketDeployment(this, 'WebPage', {
      sources: [s3deploy.Source.asset(webDistPath, { exclude: ['*', '!index.html'] })],
      destinationBucket: bucket,
      prune: false,
      cacheControl: [s3deploy.CacheControl.fromString('no-cache')],
      distribution,
      distributionPaths: ['/index.html'],
    });
    page.node.addDependency(assets);

    return distribution;
  }

  private createBudget(email: string): void {
    new budgets.CfnBudget(this, 'MonthlyBudget', {
      budget: {
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: MONTHLY_BUDGET_USD, unit: 'USD' },
      },
      notificationsWithSubscribers: [50, 100].map((threshold) => ({
        notification: {
          notificationType: 'ACTUAL',
          comparisonOperator: 'GREATER_THAN',
          threshold,
          thresholdType: 'PERCENTAGE',
        },
        subscribers: [{ subscriptionType: 'EMAIL', address: email }],
      })),
    });
  }
}
