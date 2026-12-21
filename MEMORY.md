# Memoria del proyecto — Cannargentina

Documento de contexto para el constructor de la app. Mantener actualizado ante cada cambio relevante.

## Qué es la app
Plataforma que vincula pacientes de cannabis medicinal con ONGs y cultivadores habilitados (REPROCANN, Ley 27.350). Gestiona afiliación, turnos médicos, contratos firmados digitalmente, pedidos, puntos de lealtad y verificación documental.

## Roles
- **admin**: aprueba altas (pacientes, médicos, ONG/cultivadores) y consulta contratos. Ve "Admin" y "Contratos" en el menú.
- **doctor**: se registra con perfil médico, firma contrato de vinculación con una ONG, atiende solicitudes de adhesión y emite certificados.
- **user** (paciente): se registra, elige plan y ONG, firma contrato de adhesión, recibe turno automático con un médico.

## Entidades
`Patient`, `Doctor`, `Dispensary`, `Contract`, `AdmissionRequest`, `ReprocannRequest`, `ReprocannCertificate`, `Order`, `Message`, `Review`, `Reward`, `Transaction`, `AppConfig`, `User` (built-in).

Campos clave:
- `Patient.membership_tier`: bronce (10 g) / plata (20 g) / oro (40 g).
- `Patient.public_key` y `Doctor.public_key`: JWK público ECDSA P-256.
- `Doctor.degree_url` y `Doctor.specialty_diploma_url`: archivos **privados** del título de médico y del diploma de especialidad en cannabis. `Doctor.credentials_verified`: validación del administrador.
- `Contract`: `contract_type` (`doctor_ong` | `patient_ong`), firmante (`party_id`, `party_name`, `party_email`), ONG (`ong_id`, `ong_name`), `contract_text`, `document_hash` (SHA-256), `signature` (ECDSA base64), `public_key`, `server_signature`, `solana_tx_id`, `signed_at`, `status`.
- `AdmissionRequest`: flujo del médico (turno, documentación, firma dual, archivo firmado).

## Flujos implementados
### Alta de paciente (`src/pages/Onboarding.jsx`)
1. Datos personales.
2. **Filtro REPROCANN**: "¿Ya contás con REPROCANN?".
   - *Sí* → se habilita la sección con **N° de REPROCANN** (obligatorio) y la **credencial**.
   - *No* → esa sección se omite y pasa directo al **turno médico** (el médico gestiona el alta en el programa).
3. Plan de afiliación (bronce / plata / oro) + términos y pago.
4. Elige ONG y firma el **contrato de adhesión y cesión de metros de cultivo** (incluye consentimiento para que el médico gestione el alta en REPROCANN).
5. Elige médico verificado → el sistema asigna automáticamente el **primer horario libre** (`src/lib/appointments.js`, lun–vie 9–17 h, 21 días) y crea el `AdmissionRequest` ya en estado `assigned`.
6. Sube documentación (DNI frente y dorso). Se genera un par de claves ECDSA P-256 y se descarga la clave privada.

### Alta de médico (`src/pages/DoctorProfile.jsx`)
1. Datos profesionales.
2. **Título y diploma**: sube el título de médico y el diploma de la especialidad en cannabis (`DoctorCredentialsSection` + `CredentialUpload`, con validación de formato PDF/JPG/PNG y máximo 10 MB). Son obligatorios para crear el perfil.
3. Elige ONG y firma el **contrato de vinculación profesional**.
4. Se crea el perfil (no verificado hasta aprobación del admin) y se descarga la clave privada.
5. El admin revisa los documentos y valida `credentials_verified` desde `src/pages/AdminDoctors.jsx`.

### Alta de ONG
El registro crea el `Dispensary` con `is_enabled: false`: no aparece en el listado público hasta que el admin lo aprueba.

### Admisión REPROCANN (`src/pages/AdmissionRequests.jsx`, `AdmissionReview.jsx`, `MyAdmission.jsx`)
El médico toma la solicitud, pacta turno, sube la documentación en PDF, la firma con su clave privada y se ancla en Solana.

## Firma digital
- Cliente: WebCrypto ECDSA P-256. Texto del contrato → SHA-256 (`computeTextHash`) → firma ECDSA (`signHash`). La clave privada nunca sale del navegador; se descarga como JSON.
- Anclaje: Cloudflare Worker externo `https://cannarg-sign.workers.dev/sign` devuelve `server_signature` (HMAC) y `solana_tx_id`. Si el worker no responde, el contrato queda firmado igual y sin anclaje.
- Utilidades: `src/lib/reprocannCrypto.js` (cripto), `src/lib/contracts.js` (textos de contrato, firma y armado del archivo descargable), `src/lib/downloads.js` (descarga de TXT/CSV).

## Panel de administración
- `src/pages/AdminPanel.jsx`: pacientes y dispensarios pendientes, habilitar/deshabilitar.
- `src/pages/AdminContracts.jsx` (protegido por `AdminPasswordGate`):
  - **Altas de usuarios**: aprobar/rechazar altas de pacientes, médicos y ONG, con "Aprobar todas".
  - **Contratos firmados**: agrupados por firmante; descarga individual del contrato firmado (texto + hash + firma + tx Solana) y enlace a Solscan.
  - **Descargar todo (CSV)**: exportación tabulada de todos los contratos.

## Navegación
- `src/Layout.jsx`: header con dos renglones en escritorio (marca arriba, menú centrado debajo), tabs inferiores en móvil. Menús diferenciados para médico y admin.
- Rutas: `src/pages.config.js` (registro manual de páginas; ya no se autogenera).

## Pendientes
- Pantalla para que el paciente y el médico consulten sus propios contratos firmados.
- Verificación de firmas de contratos en la UI (existe para certificados en `VerifyCertificate`).