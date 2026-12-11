import { Router } from 'express';
import {
    actualizarEstadoReporte,
    crearReporte,
    listarReportes,
} from '../controllers/reportesController';

const router = Router();

router.get('/', listarReportes);
router.post('/', crearReporte);
router.patch('/:id/estado', actualizarEstadoReporte);

export default router;