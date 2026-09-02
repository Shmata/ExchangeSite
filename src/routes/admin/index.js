import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { adminWriteLimiter } from '../../middleware/rateLimit.js';
import { countCurrencies, listCurrencies } from '../../models/currencies.js';
import { countCoins, listCoins } from '../../models/coins.js';
import { countPriceRecords, listPriceRecords } from '../../models/priceHistory.js';
import { listUsers } from '../../models/users.js';
import authRoutes from './auth.js';
import currencyRoutes from './currencies.js';
import coinRoutes from './coins.js';
import historyRoutes from './history.js';
import contentRoutes from './content.js';
import userRoutes from './users.js';

const router = Router();

router.use((req, res, next) => {
  res.locals.isAdminArea = true;
  res.locals.adminPath = req.baseUrl + req.path;
  next();
});

router.use(authRoutes);
router.use(requireAuth);
router.use(adminWriteLimiter);

router.get('/', (req, res) => {
  const currencyStats = countCurrencies();
  const coinStats = countCoins();
  res.render('admin/dashboard', {
    title: 'داشبورد',
    currencyStats,
    coinStats,
    historyCounts: {
      currency: countPriceRecords('currency'),
      coin: countPriceRecords('coin'),
    },
    userCount: listUsers().length,
    recentCurrencies: listCurrencies({ sort: 'updated', dir: 'desc' }).slice(0, 6),
    recentCoins: listCoins({ sort: 'updated', dir: 'desc' }).slice(0, 5),
    recentHistory: listPriceRecords('currency', { perPage: 8 }).rows,
  });
});

router.use('/currencies', currencyRoutes);
router.use('/coins', coinRoutes);
router.use('/history', historyRoutes);
router.use('/content', contentRoutes);
router.use('/users', requireRole('admin'), userRoutes);

export default router;
