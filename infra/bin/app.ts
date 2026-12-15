import { fileURLToPath } from 'node:url';
import { App, Tags } from 'aws-cdk-lib';
import { MovieNightStack } from '../lib/movie-night-stack.js';

const app = new App();
const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const budgetEmail = process.env.BUDGET_EMAIL;

const stack = new MovieNightStack(app, 'MovieNight', {
  env: { region: 'eu-north-1' },
  description: 'Movie Night: CloudFront, S3, ECS Fargate and RDS Postgres',
  repoRoot,
  webDistPath: fileURLToPath(new URL('../../apps/web/dist', import.meta.url)),
  ...(budgetEmail ? { budgetEmail } : {}),
});
Tags.of(stack).add('project', 'movie-night');
