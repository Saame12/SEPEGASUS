import {randomBytes} from 'node:crypto';
import {database} from './db.js';
import {hash, verify} from './domain.js';
import {calculateDiscount, catalogPromotions} from './promotions.js';
import {reservationMinutes} from './reservations.js';
import {UserRepository} from './repositories/UserRepository.js';
import {SessionRepository} from './repositories/SessionRepository.js';
import {InventoryRepository} from './repositories/InventoryRepository.js';
import {CatalogRepository} from './repositories/CatalogRepository.js';
import {CheckoutRepository} from './repositories/CheckoutRepository.js';
import {AuthService} from './services/AuthService.js';
import {SessionService} from './services/SessionService.js';
import {CatalogService} from './services/CatalogService.js';
import {OrderPricingService} from './services/OrderPricingService.js';
import {OnlinePricingPolicy} from './services/pricing/OnlinePricingPolicy.js';
import {OfflinePricingPolicy} from './services/pricing/OfflinePricingPolicy.js';
import {OnlineCheckoutService} from './services/OnlineCheckoutService.js';
import {OfflineCheckoutService} from './services/OfflineCheckoutService.js';
import {OrderReadRepository} from './repositories/OrderReadRepository.js';
import {OrderLifecycleRepository} from './repositories/OrderLifecycleRepository.js';
import {ManagerOrderService} from './services/ManagerOrderService.js';
import {CustomerOrderService} from './services/CustomerOrderService.js';
import {OrderStockService} from './services/OrderStockService.js';
import {changeReservation} from './reservations.js';
import {recognizeCommission, commissionReport} from './commissions.js';
import {StoreRepository} from './repositories/StoreRepository.js';
import {StoreService} from './services/StoreService.js';
import {PromotionRepository} from './repositories/PromotionRepository.js';
import {PromotionService} from './services/PromotionService.js';
import {ReportRepository} from './repositories/ReportRepository.js';
import {StoreReportService} from './services/StoreReportService.js';
import {AccountService} from './services/AccountService.js';
import {PaymentSimulationService} from './services/PaymentSimulationService.js';
import {StaffRepository} from './repositories/StaffRepository.js';
import {StaffAdministrationService} from './services/StaffAdministrationService.js';
import {EmployeeDataService} from './services/EmployeeDataService.js';

// Only this composition root selects concrete storage, crypto and promotion adapters.
const users = new UserRepository(database);
const sessions = new SessionRepository(database);
export const inventory = new InventoryRepository(database);
const orders = new CheckoutRepository(database);
export const orderAudit = orders;
export const orderRead = new OrderReadRepository(database);
const lifecycleOrders = new OrderLifecycleRepository(database);
const orderStock = new OrderStockService({inventory, reservations: {change: changeReservation}});
export const managerOrders = new ManagerOrderService({unitOfWork: database, orders: lifecycleOrders, audit: orders,
  stock: orderStock, commissions: {recognize: recognizeCommission}, references: prefix => prefix + '-' + randomBytes(8).toString('hex')});
export const customerOrders = new CustomerOrderService({unitOfWork: database, orders: lifecycleOrders, audit: orders});
const promotions = {calculate: calculateDiscount, list: catalogPromotions};
export const authService = new AuthService({users, passwords: {hash, verify}});
export const sessionService = new SessionService({sessions, users, tokenFactory: () => randomBytes(32).toString('hex')});
export const accounts = new AccountService({users, sessions, passwords: {hash, verify}, unitOfWork: database});
export const stores = new StoreRepository(database);
export const storeService = new StoreService({stores, inventory, unitOfWork: database});
export const promotionService = new PromotionService(new PromotionRepository(database));
export const storeReports = new StoreReportService({reports: new ReportRepository(database), commissions: {report: commissionReport}});
const staff = new StaffRepository(database);
export const staffAdministration = new StaffAdministrationService({staff, passwords: {hash}});
export const employeeData = new EmployeeDataService({staff, stores, orders: orderRead, commissions: {report: commissionReport}});
export const paymentSimulation = new PaymentSimulationService({unitOfWork: database, orders: lifecycleOrders,
  reservations: {change: changeReservation}, audit: orders, reference: () => 'SIM-' + randomBytes(10).toString('hex')});
export const readiness = () => database.rows('SELECT 1');
export const catalogService = new CatalogService({catalog: new CatalogRepository(database), promotions});
export const pricingService = new OrderPricingService({inventory, promotions,
  policies: {online: new OnlinePricingPolicy(users), offline: new OfflinePricingPolicy(users)}});
const codes = {order: prefix => prefix + '-' + randomBytes(6).toString('hex').toUpperCase(),
  payment: () => 'POS-SIM-' + randomBytes(8).toString('hex')};
export const onlineCheckout = new OnlineCheckoutService({unitOfWork: database, pricing: pricingService, orders, inventory, codes, reservationMinutes});
export const offlineCheckout = new OfflineCheckoutService({unitOfWork: database, pricing: pricingService, orders, inventory, codes,
  guestPassword: () => hash(randomBytes(32).toString('hex'))});
