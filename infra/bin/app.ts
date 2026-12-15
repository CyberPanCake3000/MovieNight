import { fileURLToPath } from 'node:url';
import { App, Tags } from 'aws-cdk-lib';
import { MovieNightStack } from '../lib/movie-night-stack.js';

const app = new App();
const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const budgetEmail = process.env.BUDGET_EMAIL;

const stack = new MovieNightStack(app, 'MovieNight', {
  env: { region: 'eu-north-1' },
  description: 'Movie Night: API Gateway, ECS Fargate and RDS Postgres',
  repoRoot,
  ...(budgetEmail ? { budgetEmail } : {}),
});
Tags.of(stack).add('project', 'movie-night');
