import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  aws_apigatewayv2 as gateway,
  aws_apigatewayv2_integrations as integrations,
  aws_budgets as budgets,
  aws_ec2 as ec2,
  aws_ecr_assets as ecrAssets,
  aws_ecs as ecs,
  aws_logs as logs,
  aws_rds as rds,
  aws_secretsmanager as secrets,
  aws_servicediscovery as discovery,
  type StackProps,
} from 'aws-cdk-lib';
import type { Construct } from 'constructs';

const API_PORT = 4000;
const DB_NAME = 'movienight';
const CLIENT_IP_HEADER = 'x-client-ip';
const MONTHLY_BUDGET_USD = 40;

interface MovieNightStackProps extends StackProps {
  repoRoot: string;
  budgetEmail?: string;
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
    const service = this.createService(vpc, database, props.repoRoot);
    database.connections.allowDefaultPortFrom(service, 'API to Postgres');
    const api = this.createGateway(vpc, service);
    if (props.budgetEmail) this.createBudget(props.budgetEmail);

    new CfnOutput(this, 'SiteUrl', { value: api.apiEndpoint });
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

  private createService(
    vpc: ec2.Vpc,
    database: rds.DatabaseInstance,
    repoRoot: string,
  ): ecs.FargateService {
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

    const cluster = new ecs.Cluster(this, 'Cluster', {
      vpc,
      defaultCloudMapNamespace: { name: 'movie-night.internal' },
    });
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
        exclude: ['infra/lib', 'infra/bin', 'infra/scripts', 'README.md'],
      }),
      portMappings: [{ containerPort: API_PORT }],
      environment: {
        PORT: String(API_PORT),
        DB_HOST: database.dbInstanceEndpointAddress,
        DB_PORT: database.dbInstanceEndpointPort,
        DB_NAME,
        CLIENT_IP_HEADER,
      },
      secrets: {
        DB_USER: ecs.Secret.fromSecretsManager(database.secret, 'username'),
        DB_PASSWORD: ecs.Secret.fromSecretsManager(database.secret, 'password'),
        TMDB_READ_TOKEN: ecs.Secret.fromSecretsManager(appSecret, 'TMDB_READ_TOKEN'),
        DEMO_PASSWORD: ecs.Secret.fromSecretsManager(appSecret, 'DEMO_PASSWORD'),
      },
      healthCheck: {
        command: [
          'CMD-SHELL',
          `wget -q -O /dev/null http://127.0.0.1:${API_PORT}/api/health || exit 1`,
        ],
        interval: Duration.seconds(15),
        startPeriod: Duration.minutes(2),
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
      cloudMapOptions: {
        name: 'api',
        containerPort: API_PORT,
        dnsRecordType: discovery.DnsRecordType.SRV,
      },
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

    return service;
  }

  private createGateway(vpc: ec2.Vpc, service: ecs.FargateService): gateway.HttpApi {
    if (!service.cloudMapService) throw new Error('the API service is not discoverable');

    const linkGroup = new ec2.SecurityGroup(this, 'GatewayLinkGroup', {
      vpc,
      description: 'API Gateway to the API container',
      allowAllOutbound: false,
    });
    service.connections.allowFrom(linkGroup, ec2.Port.tcp(API_PORT), 'API Gateway');

    const api = new gateway.HttpApi(this, 'Gateway', {
      description: 'Movie Night',
      createDefaultStage: false,
      defaultIntegration: new integrations.HttpServiceDiscoveryIntegration(
        'Api',
        service.cloudMapService,
        {
          vpcLink: new gateway.VpcLink(this, 'GatewayLink', {
            vpc,
            subnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
            securityGroups: [linkGroup],
          }),
          parameterMapping: new gateway.ParameterMapping().overwriteHeader(
            CLIENT_IP_HEADER,
            gateway.MappingValue.contextVariable('identity.sourceIp'),
          ),
        },
      ),
    });
    api.addStage('DefaultStage', {
      stageName: '$default',
      autoDeploy: true,
      throttle: { rateLimit: 50, burstLimit: 100 },
    });

    return api;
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
