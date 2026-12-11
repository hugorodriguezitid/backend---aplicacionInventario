import { Router } from 'express';
import {
    actualizarItem,
    crearItem,
    listarItems,
    obtenerItemPorId,
} from '../controllers/itemsController';

const router = Router();

router.get('/', listarItems);
router.get('/:id', obtenerItemPorId);
router.post('/', crearItem);
router.patch('/:id', actualizarItem);

export default router;