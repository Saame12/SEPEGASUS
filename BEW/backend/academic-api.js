import {offlineCheckout, employeeData, staffAdministration, paymentSimulation} from './composition.js';
import {CheckoutController} from './http/CheckoutController.js';
import {EmployeeController} from './http/EmployeeController.js';
import {PaymentController} from './http/PaymentController.js';
export {ensureManagerProfiles} from './manager-profiles.js';

// Compatibility registration point for the report's employee/customer APIs.
export function registerAcademicApi({route, auth, manager}) {
  const employees = new EmployeeController({employees: employeeData, administration: staffAdministration,
    authorize: auth, authorizeManager: manager});
  employees.registerRoutes(route);
  new CheckoutController({service: offlineCheckout, authorize: req => employees.employee(req), prefix: '/api/employee/orders'}).registerRoutes(route);
  new PaymentController({payments: paymentSimulation, authorize: auth}).registerRoutes(route);
}
