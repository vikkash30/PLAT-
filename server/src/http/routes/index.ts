import { Router } from 'express';
import authRoutes from './auth.routes';
import cashierRoutes from './cashier.routes';
import kitchenRoutes from './kitchen.routes';
import publicRoutes from './public.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/public', publicRoutes);
router.use('/kitchen', kitchenRoutes);
router.use('/cashier', cashierRoutes);

export default router;
