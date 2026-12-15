import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { MovieNightStack } from './movie-night-stack.js';

describe('MovieNightStack', () => {
  let template: Template;

  beforeAll(() => {
    const stack = new MovieNightStack(new App(), 'Test', {
      repoRoot: fileURLToPath(new URL('../..', import.meta.url)),
    });
    template = Template.fromStack(stack);
  }, 60_000);

  it('keeps the database and the API container closed to the internet', () => {
    template.hasResourceProperties('AWS::RDS::DBInstance', {
      PubliclyAccessible: false,
      StorageEncrypted: true,
    });
    const groups = template.findResources('AWS::EC2::SecurityGroup', {
      Properties: {
        SecurityGroupIngress: Match.arrayWith([Match.objectLike({ CidrIp: '0.0.0.0/0' })]),
      },
    });
    expect(Object.keys(groups)).toHaveLength(0);
  });

  it('passes credentials to the API as secrets, not as plain settings', () => {
    template.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: [
        Match.objectLike({
          Secrets: Match.arrayWith([
            Match.objectLike({ Name: 'DB_PASSWORD' }),
            Match.objectLike({ Name: 'TMDB_READ_TOKEN' }),
          ]),
        }),
      ],
    });
  });

  it('tells the API the real visitor address, whatever the visitor sends', () => {
    template.hasResourceProperties('AWS::ApiGatewayV2::Integration', {
      ConnectionType: 'VPC_LINK',
      RequestParameters: { 'overwrite:header.x-client-ip': '$context.identity.sourceIp' },
    });
  });
});
