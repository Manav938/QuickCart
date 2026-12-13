import { Router } from 'express';
import { generateSmartBasket } from '../controllers/smartBasketController.js';

const router = Router();

router.post('/generate', generateSmartBasket);

export default router;
