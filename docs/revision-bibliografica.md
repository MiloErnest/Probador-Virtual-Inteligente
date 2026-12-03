# Revisión bibliográfica y análisis de la competencia

> Ep1-Hu5. Qué existe ya, con qué tecnología y con qué limitaciones, para no
> reinventar nada y poder decir en qué se diferencia TRAMA. Completa el estado
> del arte y la matriz de antecedentes del documento del proyecto con lo que la
> revisión final del 01/12/2026 encontró que faltaba: CP-VTON, OOTDiffusion,
> CatVTON, las métricas, un banco de pruebas y la DOFA. Escrita el 02/12/2026;
> cada fuente se comprobó en su publicación original.

## 1. Soluciones comerciales

Hay dos familias de productos, y TRAMA no está en ninguna de las dos.

- **Diseño 3D de prendas** (CLO, Browzwear, Style3D). Se pensaron para el
  diseñador industrial: patronaje en 3D, simulación física de la tela y
  digitalización de telas con equipos de medida.
- **Probadores virtuales para el comprador** (Google, FASHN). Le ponen a una
  persona una prenda que ya existe en una tienda.

| Solución | Qué resuelve | Con qué tecnología | Limitación para un taller |
|---|---|---|---|
| **CLO 3D** (CLO Virtual Fashion) | Diseñar la prenda en 3D a partir del patrón y verla caer con la tela elegida. | Simulación física. Las propiedades de cada tela (peso, grosor, flexión, estiramiento) se miden con el *Fabric Kit* y se introducen en su modo *Emulator* (CLO, s. f.). | Exige el patrón de la prenda y medir cada tela con el kit físico; la exactitud que se anuncia (un 90 %) es un dato del propio fabricante (CLO, s. f.). No parte de una foto ni de un boceto. |
| **Browzwear VStitcher** | Diseño, ajuste y presentación de prendas en 3D para marcas grandes. | Simulación física. Su *Fabric Analyzer* mide grosor, estiramiento y flexión, y se conecta con escáneres de materiales como Vizoo (Browzwear, s. f.). | Pensado para equipos de producto con patronistas; la digitalización de cada tela necesita equipo especializado. |
| **Style3D** | Plataforma de diseño 3D con «tela digital» de punta a punta. | Escáner de tela, medidor de flexión y medidor de tracción automáticos, presentados por Linctex, su proveedor, en la feria ITMA 2023. | Mismo enfoque: hardware de digitalización y patronaje 3D. Fuera del alcance de una modista o un taller pequeño. |
| **Google Shopping: probador de ropa** (2023) | El comprador ve una prenda de tienda puesta en modelos reales de distintas tallas y tonos de piel. | Difusión con dos U-Net, una para la prenda y otra para la persona, que comparten información por atención cruzada (Google, 2023). En 2024 se amplió a vestidos (Google, 2024). | La prenda la sube el comercio, los modelos los fotografió Google, y no se cambia la tela: es un catálogo, no una herramienta de diseño. |
| **FASHN** | Probador virtual por API para tiendas en línea; publicó además FASHN VTON 1.5 con pesos abiertos (Apache 2.0). | Modelo generativo que viste la foto de una persona con la imagen de una prenda. | Regenera una zona alrededor del torso e inventa detalles. TRAMA lo usa en su probador, y por eso compone el resultado sobre la foto original (`app/probador/conservar.py`). No cambia la tela de una prenda. |

**Lo que ninguna hace:** tomar la fotografía de una prenda que el taller ya
tiene, o el boceto de una que no existe, y enseñarla con las telas de un
catálogo sin cambiar su forma, una al lado de la otra. Ese es el hueco de
TRAMA.

## 2. La línea académica: del probador con deformación a la difusión

El probador virtual basado en imagen (*image-based virtual try-on*) tiene una
línea clara, que la tabla siguiente resume en orden.

| Año | Trabajo | Aporte | Qué deja pendiente |
|---|---|---|---|
| 2018 | **VITON** (Han et al., CVPR) | Define la tarea: vestir la foto de una persona con la imagen de una prenda, sin 3D, en dos etapas (una prenda gruesa y un refinado). Publica el conjunto de datos que se usó durante años. | La deformación de la prenda pierde detalle: logotipos y texto salen borrosos. |
| 2018 | **CP-VTON** (Wang et al., ECCV) | Un *Geometric Matching Module* aprende una deformación de placa delgada (TPS) que ajusta la prenda al cuerpo, y un *Try-On Module* predice una máscara de composición entre la prenda deformada y la persona. Conserva mejor texturas, logotipos y bordados. | Resolución baja (256 × 192) y fallos con poses complejas. |
| 2021 | **VITON-HD** (Choi et al., CVPR) | Lleva la tarea a 1024 × 768 con normalización consciente del desalineado (ALIAS) y publica un conjunto de datos en alta resolución. | Sigue dependiendo de deformar la prenda; donde la deformación falla, el resultado también. |
| 2023 | **TryOnDiffusion** (Zhu et al., CVPR) | Primer gran salto a la difusión: dos U-Net (persona y prenda) que se comunican por atención cruzada, sin deformación explícita. | Modelo cerrado, de cómputo muy alto. |
| 2024 | **OOTDiffusion** (Xu et al., AAAI 2025) | Una *outfitting UNet* extrae los rasgos de la prenda y los funde en la autoatención de la U-Net que elimina ruido, sin deformación. El *outfitting dropout* permite regular cuánto se impone la prenda. Código abierto. | Hereda el sesgo de la difusión: inventa detalles que la prenda no tiene. |
| 2024 | **IDM-VTON** (Choi et al., ECCV) | Combina un codificador de alto nivel (IP-Adapter) con una U-Net de detalle para conservar mejor la identidad de la prenda en fotos reales. | Licencia no comercial. |
| 2025 | **CatVTON** (Chong et al., ICLR) | Basta concatenar prenda y persona en una sola imagen de entrada: sin codificadores de imagen ni de texto y sin atención cruzada. 899 M de parámetros, de los que solo se entrenan 49,6 M, y sin estimar la pose ni segmentar a la persona. | Licencia no comercial. Su demo estaba caída cuando se eligió el modelo del probador. |
| 2025 | **Leffa** (Zhou et al., CVPR) | Aprende dónde mirar en la prenda (*flow fields* en la atención) para no deformar los detalles. | Medido en TRAMA el 02/12/2026 (Ep11-Hu26): drapea bien el cuerpo, pero su máscara propia convierte una falda de sirena en columna, y su API no deja cambiarla. Descartado. |

**Lo que dice esta línea para TRAMA:** todos estos trabajos INVENTAN la imagen,
y cuanto más potentes, más realistas son sus invenciones. Sirven para la
pregunta del probador («¿cómo me queda a mí?») y por eso el probador de TRAMA
usa uno (FASHN VTON 1.5). Pero no sirven para comparar telas: si dos pruebas
de la misma prenda difieren en pliegues, mangas o largo, ya no se está
comparando solo la tela. Por eso el motor de telas de TRAMA es determinista y
no generativo: conserva la forma, los pliegues y la luz de la foto por
construcción, y solo cambia el material.

## 3. Cómo se miden estos trabajos

| Métrica | Qué mide | Cuándo se usa |
|---|---|---|
| **SSIM** (Wang et al., 2004) | Parecido estructural entre la imagen generada y la de referencia: luminancia, contraste y estructura. | Pruebas **emparejadas**, donde existe la foto real de la persona con esa prenda. |
| **LPIPS** (Zhang et al., 2018) | Distancia perceptual entre dos imágenes, medida con los rasgos de una red neuronal; se ajusta mejor que SSIM al juicio humano. | Pruebas emparejadas. |
| **FID** (Heusel et al., 2017) | Distancia entre la distribución de las imágenes generadas y la de las reales, en el espacio de rasgos de Inception. | Pruebas **no emparejadas** (otra prenda sobre la persona), donde no hay referencia exacta. |
| **KID** (Bińkowski et al., 2018) | Como FID, pero sin sesgo con muestras pequeñas. | Pruebas no emparejadas con pocos ejemplos. |

**El banco de pruebas: VTBench (Hu et al., 2025).** Sus autores sostienen que
estas métricas encajan mal con lo que percibe una persona en las pruebas no
emparejadas, y que los conjuntos de prueba son casi todos de interior.
Proponen una evaluación por dimensiones, con conjuntos de prueba, métricas y
anotaciones de preferencia humana para cada una. Cuentan las dimensiones de
forma distinta según la versión del artículo.

**Cómo se mide en TRAMA.** El motor de telas no genera nada que comparar con
una distribución: sus pruebas automáticas miden propiedades concretas, cada
una un fallo que existió. Por ejemplo, la junta del mosaico (`medir_junta`),
el parecido de silueta entre un boceto y su prenda (`parecido_de_silueta`) o
que el brillo de una seda sea blanco y caiga en las crestas
(`tests/test_motor.py`). El probador se mide con su propio banco
(`scripts/banco_probador.py`), sobre todas las pruebas guardadas y sin gastar
cuota.

## 4. DOFA preliminar

| | Favorable | Desfavorable |
|---|---|---|
| **Interno** | **Fortalezas.** La forma de la prenda no cambia entre pruebas: comparar es justo. Funciona con una foto o con un boceto. Gratis y sin IA para las telas, que es lo que más se usa. Aplicación web que también se instala en el celular. Accesible con teclado y lector de pantalla. | **Debilidades.** La tela se ve, no se toca: el tacto, el gramaje y la caída en movimiento no se pueden mostrar. La prenda generada desde un boceto se parece pero no es un calco. El probador inventa detalles, y los vestidos de noche complejos no los reproduce. Los pesos del analizador de personas son de uso no comercial. |
| **Externo** | **Oportunidades.** Los talleres pequeños y las modistas no tienen herramientas digitales a su alcance: las 3D exigen patronaje y equipos de medida. Las tiendas de telas podrían ofrecer su catálogo para probarlo. Los modelos de prueba virtual abiertos mejoran cada pocos meses, y el probador puede cambiar de modelo sin rehacerse. | **Amenazas.** Los grandes (Google, las plataformas 3D) podrían añadir el cambio de tela. Los modelos abiertos que valen para uso comercial son pocos. La cuota gratuita de Hugging Face es pequeña, y la IA de pago para los bocetos cuesta dinero. |

**Oportunidad de diferenciación.** TRAMA no compite con la simulación física
de CLO o Browzwear ni con el probador de Google. Ocupa el hueco entre ellos:
la persona que elige la tela de una prenda concreta y quiere verla puesta
antes de comprar el metraje, sin patrones, sin hardware y sin pagar por cada
prueba.

## Referencias

Bińkowski, M., Sutherland, D. J., Arbel, M., & Gretton, A. (2018).
Demystifying MMD GANs. *International Conference on Learning
Representations (ICLR)*.

Browzwear. (s. f.). *VStitcher* y *Fabric Analyzer*.
https://browzwear.com/products/v-stitcher

Choi, S., Park, S., Lee, M., & Choo, J. (2021). VITON-HD: High-resolution
virtual try-on via misalignment-aware normalization. *IEEE/CVF Conference on
Computer Vision and Pattern Recognition (CVPR)*.

Choi, Y., Kwak, S., Lee, K., Choi, H., & Shin, J. (2024). Improving diffusion
models for authentic virtual try-on in the wild. *European Conference on
Computer Vision (ECCV)*.

Chong, Z., Dong, X., Li, H., et al. (2025). CatVTON: Concatenation is all you need for virtual
try-on with diffusion models. *International Conference on Learning
Representations (ICLR)*. https://arxiv.org/abs/2407.15886

CLO Virtual Fashion. (s. f.). *Fabric Kit Manual* y *Fabric Physical Properties*.
https://support.clo3d.com/hc/en-us/articles/360041074334-Fabric-Kit-Manual

Google. (2023, 14 de junio). *How AI makes virtual try-on more realistic*.
https://blog.google/products/shopping/virtual-try-on-google-generative-ai/

Google. (2024). *Virtually try on dresses with our AI shopping tool*.
https://blog.google/products/shopping/virtual-try-on-dresses/

Han, X., Wu, Z., Wu, Z., Yu, R., & Davis, L. S. (2018). VITON: An image-based
virtual try-on network. *IEEE/CVF Conference on Computer Vision and Pattern
Recognition (CVPR)*, 7543–7552.

Heusel, M., Ramsauer, H., Unterthiner, T., Nessler, B., & Hochreiter, S.
(2017). GANs trained by a two time-scale update rule converge to a local Nash
equilibrium. *Advances in Neural Information Processing Systems (NeurIPS)*, 30.

Hu, X., Liang, Y., Luo, D., Peng, X., Zhang, J., Zhu, J., Wang, C., & Fu, Y.
(2025). *VTBench: Comprehensive benchmark suite towards
real-world virtual try-on models* [Preprint]. arXiv:2505.19571.
https://arxiv.org/abs/2505.19571

Wang, B., Zheng, H., Liang, X., Chen, Y., Lin, L., & Yang, M. (2018). Toward
characteristic-preserving image-based virtual try-on network. *European
Conference on Computer Vision (ECCV)*, 589–604.

Wang, Z., Bovik, A. C., Sheikh, H. R., & Simoncelli, E. P. (2004). Image
quality assessment: From error visibility to structural similarity. *IEEE
Transactions on Image Processing*, 13(4), 600–612.

Xu, Y., Gu, T., Chen, W., & Chen, A. (2025). OOTDiffusion: Outfitting fusion
based latent diffusion for controllable virtual try-on. *Proceedings of the
AAAI Conference on Artificial Intelligence*, 39(9), 8996–9004.

Zhang, R., Isola, P., Efros, A. A., Shechtman, E., & Wang, O. (2018). The
unreasonable effectiveness of deep features as a perceptual metric.
*IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*,
586–595.

Zhou, Z., et al. (2025).
Learning flow fields in attention for controllable person image generation.
*IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*.

Zhu, L., Yang, D., Zhu, T., Reda, F., Chan, W., Saharia, C., Norouzi, M., &
Kemelmacher-Shlizerman, I. (2023). TryOnDiffusion: A tale of two UNets.
*IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*.
