import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { AppResolver } from './app.resolver.js';
import { HealthModule } from './health/health.module.js';
import { MoneyModule } from './money/money.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReplicaHeaderMiddleware } from './replica/replica-header.middleware.js';
import { ReplicaModule } from './replica/replica.module.js';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: true,
      playground: false,
      plugins: [ApolloServerPluginLandingPageLocalDefault()],
    }),
    HealthModule,
    MoneyModule,
    PrismaModule,
    ReplicaModule,
  ],
  providers: [AppResolver],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(ReplicaHeaderMiddleware).forRoutes('{*path}');
  }
}
