import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { HealthModule } from '../health/health.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ReplicaHeaderMiddleware } from '../replica/replica-header.middleware.js';
import { ReplicaModule } from '../replica/replica.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { AppResolver } from './app.resolver.js';
import { BearerAuthMiddleware } from './bearer-auth.middleware.js';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: true,
      playground: false,
      includeStacktraceInErrorResponses: false,
      formatError: (error) =>
        error.extensions?.code === 'INTERNAL_SERVER_ERROR'
          ? {
              message: 'Wallet service unavailable',
              extensions: { code: 'INTERNAL_SERVER_ERROR' },
            }
          : error,
      maxRecursiveSelections: 128,
      plugins: [ApolloServerPluginLandingPageDisabled()],
    }),
    PrismaModule,
    ReplicaModule,
    HealthModule,
    WalletModule,
  ],
  providers: [AppResolver],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(ReplicaHeaderMiddleware).forRoutes('{*path}');
    consumer.apply(BearerAuthMiddleware).exclude('health').forRoutes('{*path}');
  }
}
