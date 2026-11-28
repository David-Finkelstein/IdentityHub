import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { BlogDigestService } from '../src/blog-digest/blog-digest.service';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  const digest = app.get(BlogDigestService);
  const result = await digest.runOnce();
  console.log(JSON.stringify(result));
  await app.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});