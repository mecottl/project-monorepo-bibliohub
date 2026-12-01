import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import typeormConfig from '@config/typeorm.config';
import { AuthModule } from '@modules/auth/auth.module';
import { JwtAuthGuard } from '@common/auth/jwt-auth.guard';
import { RolesGuard } from '@common/auth/roles.guard';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CatalogoModule } from '@modules/catalogo/catalogo.module';
import { InventarioModule } from '@modules/inventario/inventario.module';
import { ClientesModule } from '@modules/clientes/clientes.module';
import { VentasModule } from '@modules/ventas/ventas.module';
import { CajaModule } from '@modules/caja/caja.module';
import { PuntosModule } from '@modules/puntos/puntos.module';
import { DevolucionesModule } from '@modules/devoluciones/devoluciones.module';
import { ProveedoresModule } from '@modules/proveedores/proveedores.module';
import { ReportesModule } from '@modules/reportes/reportes.module';
import { ConfiguracionModule } from '@modules/configuracion/configuracion.module';
import { EmpleadosModule } from '@modules/empleados/empleados.module';
import { CarritoModule } from '@modules/carrito/carrito.module';
import { PedidosModule } from '@modules/pedidos/pedidos.module';
import { BitacoraModule } from '@modules/bitacora/bitacora.module';
import { ActorInterceptor } from '@common/logging/actor.interceptor';
import { OcultarDatosInternosInterceptor } from '@common/auth/ocultar-datos-internos.interceptor';
import { CuentaModule } from '@modules/cuenta/cuenta.module';
import { HealthModule } from '@modules/health/health.module';
import { TelemetriaModule } from '@modules/telemetria/telemetria.module';
import { ListaDeseosModule } from '@modules/lista-deseos/lista-deseos.module';
import { SeoModule } from '@modules/seo/seo.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      load: [typeormConfig],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): TypeOrmModuleOptions =>
        config.get<TypeOrmModuleOptions>('database')!,
    }),
    // Tope general por IP; los endpoints de auth ponen uno más estricto con @Throttle.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    AuthModule,
    CatalogoModule,
    InventarioModule,
    ClientesModule,
    VentasModule,
    CajaModule,
    PuntosModule,
    DevolucionesModule,
    ProveedoresModule,
    ReportesModule,
    ConfiguracionModule,
    EmpleadosModule,
    CarritoModule,
    PedidosModule,
    ListaDeseosModule,
    SeoModule,
    CuentaModule,
    BitacoraModule,
    HealthModule,
    TelemetriaModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: ActorInterceptor },
    { provide: APP_INTERCEPTOR, useClass: OcultarDatosInternosInterceptor },
  ],
})
export class AppModule {}
