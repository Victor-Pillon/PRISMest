import { Routes } from '@angular/router';
import { authGuard, loginGuard } from '../core/guards/auth.guard';
import { LoginComponent } from '../features/login/login';
import { LayoutComponent } from '../layout/layout';
import { DashboardHome } from '../features/dashboard/dashboard-home/dashboard-home';
import { ProductionLineList } from '../features/production-line/production-line-list/production-line-list';
import { MachineList } from '../features/machines/machine-list/machine-list';
import { SensorList } from '../features/sensor/sensor-list/sensores';
import { DeviceList } from '../features/device/device-list/device-list';
import { DeviceForm } from '../features/device/device-form/device-form';
import { DeviceDetails } from '../features/device/device-details/device-details';
import { HistoryList } from '../features/history/history-list';
import { UserList } from '../features/user/user-list/user-list';
import { UserForm } from '../features/user/user-form/user-form';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [loginGuard]
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        component: DashboardHome
      },
      {
        path: 'linhas',
        component: ProductionLineList
      },
      {
        path: 'maquinas',
        component: MachineList
      },
      {
        path: 'sensores',
        component: SensorList
      },
      {
        path: 'historico',
        component: HistoryList
      },
      {
        path: 'dispositivos',
        children: [
          {
            path: '',
            component: DeviceList
          },
          {
            path: 'novo',
            component: DeviceForm
          },
          {
            path: 'editar/:id',
            component: DeviceForm
          },
          {
            path: 'detalhes/:id',
            component: DeviceDetails
          }
        ]
      },
      {
        path: 'usuarios',
        children: [
          {
            path: '',
            component: UserList
          },
          {
            path: 'novo',
            component: UserForm
          },
          {
            path: 'editar/:id',
            component: UserForm
          }
        ]
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  }
];
