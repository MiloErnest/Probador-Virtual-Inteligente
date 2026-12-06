# Ep11-Hu7 · Cuota suficiente para un uso real del probador

Escrito el 5 de diciembre de 2026. Precios leídos ese día en las páginas
oficiales enlazadas. **No se contrata nada: se decide.**

## El problema

El probador viste a la persona con FASHN VTON 1.5, en un Space gratuito de
Hugging Face que corre sobre ZeroGPU. Cada prueba gasta GPU de la cuota
**diaria** de quien llama, y la cuota la comparten todos los usuarios de la
instalación, porque todos llaman con el mismo `HF_TOKEN`. Una prueba tarda unos
28 s (medido en septiembre, ver `CLAUDE.md`, «El probador», punto 1).

## Las opciones

Las «pruebas al día» son una cuenta: segundos de cuota entre 28 s. Si el Space
reserva más GPU de la que usa, salen menos.

| Opción | Coste | Pruebas al día (estimadas) | Qué hay que hacer |
|---|---|---|---|
| Sin cuenta | 0 | ~4 (2 min) | Nada. Era lo de antes de `HF_TOKEN`. |
| **Cuenta gratuita con `HF_TOKEN`** (lo de hoy) | **0** | **~10** (5 min) | Nada: ya está. |
| **Cuenta PRO de Hugging Face** | **9 USD/mes**; pasado el cupo, 1 USD cada 10 min de GPU (~0,05 USD por prueba) | **~85** (40 min) | Pagar la cuenta y usar su token. Ni una línea de código. |
| Alojar el modelo en Modal (pago por segundo) | L4 a 0,000206 USD/s ≈ **0,006 USD por prueba**; el plan Starter trae 30 USD de crédito al mes | ~5.000 al mes con el crédito | Empaquetar FASHN (pesos, dependencias) como función de Modal y escribir un `ModeloDePrueba` nuevo. El primer arranque en frío tarda. |
| Alojar en RunPod Serverless | GPU de 24 GB a 0,75 USD/h ≈ 0,006 USD por prueba | Lo que se pague | Lo mismo que Modal, sin crédito gratuito. |
| Inference Endpoint de Hugging Face | L4 a 0,80 USD/h: **576 USD/mes** si está siempre encendido | Sin límite | Solo compensa con uso continuo. |
| API de FASHN | 0,075 USD por crédito, compra mínima de 7,50 USD | Lo que se pague | La página no dice cuántos créditos gasta una prueba por API: no se puede calcular. |

Fuentes: [ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu),
[precios de Hugging Face](https://huggingface.co/pricing),
[Modal](https://modal.com/pricing), [RunPod](https://www.runpod.io/pricing),
[FASHN](https://fashn.ai/pricing).

## La decisión

**Cuenta de pago del servicio (PRO de Hugging Face, 9 USD al mes) cuando haga
falta; alojar el modelo, solo por encima de unas 85 pruebas al día.**

- **Hoy no hace falta pagar.** Para el proyecto y su demostración, ~10 pruebas
  al día con la cuenta gratuita bastan, y el sistema ya avisa cuando la cuota
  se agota.
- **El primer escalón es PRO** porque multiplica la cuota por ocho sin tocar
  el código: es el mismo Space y el mismo modelo, solo cambia el token. Para un
  taller con uso real (varias personas probando a diario) cubre de sobra.
- **Alojar el modelo es más barato por prueba** (0,006 USD frente a 0,05 USD
  pasado el cupo de PRO), pero cuesta trabajo de ingeniería y mantenimiento:
  empaquetar el modelo, sus pesos y sus arranques en frío. Compensa a partir de
  unas 85 pruebas diarias, que es donde PRO empieza a cobrar por encima del cupo.
- **Inference Endpoint, no:** 576 USD al mes por tener una GPU encendida que
  se usaría unos minutos al día.

## Qué cumple

| Criterio | Cómo |
|---|---|
| Se decide entre cuenta de pago o alojar el modelo | Cuenta de pago (PRO) primero; alojar en Modal por encima de ~85 pruebas al día. |
| La decisión lleva su coste al lado | 9 USD al mes; ~0,05 USD por prueba pasado el cupo; alojar, ~0,006 USD por prueba. |

Las pruebas al día son estimaciones a partir de 28 s por prueba, no medidas con
cada cuenta.
