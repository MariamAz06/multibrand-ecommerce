import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Préfixe API — /health reste à la racine pour le healthcheck Render
  app.setGlobalPrefix('api/v1', {
    exclude: ['health'],
  });

  app.use(helmet());
  app.use(cookieParser());

  const clientOrigins = (process.env.CLIENT_URL ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  const allowedOrigins = new Set(clientOrigins)

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => {
      const isLocalDevOrigin =
        origin !== undefined &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)

      callback(null, !origin || allowedOrigins.has(origin) || isLocalDevOrigin)
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');
}

await bootstrap();
