# Mapa del portal del cliente

- Catálogo `/catalogo` → Detalle público `/articulos/:id` → Mi selección `/seleccion`
- Mi selección → Confirmación `/reserva/confirmar` → Detalle de reserva `/mis-reservas/:id`
- Mis reservas `/mis-reservas` → Detalle de reserva → Solicitud de cancelación en esa pantalla
- Confirmación, historial y detalle de reserva → Entrar `/entrar` si falta sesión → regreso al destino
- Entrar ↔ Registro `/registro` · Dirección desconocida → página 404

Los siete casos del portal se cubren en la [tabla del README](../portal/README.md). El requisito de ajustar la devolución según la anticipación queda sujeto a una política que el negocio defina. El servicio existente aplica una sola política a reservas apartadas y el portal muestra su texto sin inventar porcentajes.
