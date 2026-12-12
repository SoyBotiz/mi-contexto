# MCP: cómo se conecta y qué se protege

El servidor habla MCP por HTTP para que otra IA lea el expediente (`servidor/memoria.py`, `servidor/app.py`).

## 1. La conexión


| Aspecto | Cómo es |
|---|---|
| Transporte | JSON-RPC 2.0 sobre HTTPS, un `POST` por mensaje a `https://micontexto.frontera42.com/api/mcp`. Acepta lotes de hasta 20 mensajes; un aviso sin `id` contesta `202` |
| Métodos | `initialize` (devuelve `protocolVersion`, `capabilities.tools`, `serverInfo` e `instructions`), `ping`, `tools/list`, `tools/call` |
| Autenticación | Llave de sólo lectura (rol `lector`) en `Authorization: Bearer …` o en `X-Llave`. Sin llave: `401` |
| Quién da la llave | Sólo quien creó la familia, desde el portal: Expediente → Conectar otra IA. La puede cambiar o quitar; al cambiarla, la anterior deja de servir |
| Acciones | `buscar_hecho`, `que_no_se_menciona`, `resumen_de_la_semana`, `contexto_para`. Las cuatro son de lectura |
| Qué devuelve | El resultado como JSON dentro de `content[0].text`. Una acción que no existe da el error `-32602`; un método que no existe, `-32601` |
| Límites | Cuerpo de hasta 20 KB; `consulta` a 400 caracteres, `de` a 60 y `mensaje` a 2 000 |

El mismo expediente se entrega también sin MCP, con la misma llave: `GET /api/memoria` (JSON), `/api/memoria.md` (Markdown) y `/api/memoria.zip` (un archivo por hecho).

## 2. Criterios de seguridad

Sólo lo que está implementado.

| Criterio | Cómo se cumple | Dónde se comprueba |
|---|---|---|
| Mínimo privilegio | La llave `lector` sólo abre `/api/memoria*` y `/api/mcp`. Con ella, leer el estado, mandar un mensaje, cambiar el expediente o crear otra llave contesta `403` | `lector()` y `solo(...)` en `servidor/app.py`; `test_la_llave_de_lectura_solo_lee_la_memoria` |
| Sólo lectura en el servidor MCP | Sus cuatro acciones leen. Ninguna escribe en el expediente ni manda mensajes | `ACCIONES` y `llamar()` en `servidor/memoria.py` |
| La llave se puede revocar | Quien creó la familia la cambia o la quita; la anterior deja de servir al momento | `test_quitar_o_cambiar_la_llave_la_apaga` |
| Lo vetado no sale | Un hecho que nombra a alguien o algo marcado «no se menciona» no se entrega. De lo vetado sale sólo el nombre o el tema, para que la otra IA sepa qué callar, nunca el detalle | `hechos()` y `no_se_menciona()` en `servidor/memoria.py`; `test_hechos_con_origen_y_sin_lo_vetado` |
| Lo vetado no se busca ni se propone | `buscar_hecho` contesta `no_se_menciona` y `contexto_para` contesta `enviar: false`. Como aquí no hay un agente que entienda rodeos, la regla peca de cuidadosa: un tema se da por tocado con dos tercios de sus palabras de peso | `_veto_cuidadoso()` en `servidor/memoria.py`; `test_mcp` |
| La regla no depende de un modelo | Es una regla fija. Un texto con instrucciones escondidas no la puede convencer | `revision_fija()` en `servidor/agentes.py`; `test_instrucciones_escondidas_no_saltan_la_regla` |
| Sin contraseña en un panel de escritorio | Código de un solo uso de diez minutos; con tope de intentos por dirección | `/api/vinculo` en `servidor/app.py` |
| Entradas acotadas | Tamaños topados y todo lo que entra al servidor pasa por `servidor/saneo.py` | `servidor/app.py` |
| El agente sabe cómo comportarse | `initialize` devuelve instrucciones: usar sólo esos hechos, no mencionar lo vetado, no preguntarle a la persona si se acuerda | `INSTRUCCIONES` en `servidor/memoria.py` |
