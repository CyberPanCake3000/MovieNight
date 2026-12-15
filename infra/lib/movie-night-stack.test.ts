import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { MovieNightStack } from './movie-night-stack.js';

describe('MovieNightStack', () => {
  let template: Template;

  beforeAll(() => {
    const webDistPath = mkdtempSync(join(tmpdir(), 'movie-night-web-'));
    writeFileSync(join(webDistPath, 'index.html'), '<!doctype html>');
    const stack = new MovieNightStack(new App(), 'Test', {
      repoRoot: fileURLToPath(new URL('../..', import.meta.url)),
      webDistPath,
    });
    template = Template.fromStack(stack);
  }, 60_000);

  it('keeps the database and the load balancer off the internet', () => {
    template.hasResourceProperties('AWS::RDS::DBInstance', {
      PubliclyAccessible: false,
      StorageEncrypted: true,
    });
    template.hasResourceProperties('AWS::ElasticLoadBalancingV2::LoadBalancer', {
      Scheme: 'internal',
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

  it('never caches API responses', () => {
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: [
          Match.objectLike({
            PathPattern: '/api/*',
            CachePolicyId: '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
          }),
        ],
      }),
    });
  });
});
