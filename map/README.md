# Map

Records with addresses (or `lat` and `lon` fields) as pins on an
[OpenStreetMap](https://www.openstreetmap.org) map.

    x1 c map $clinics{name,address}

Addresses are looked up with OpenStreetMap's Nominatim, once each, and the map's tiles come
from OpenStreetMap's tile servers, both through the Guin service: that's what
`send_element_data` on its install card means. Map data © OpenStreetMap contributors.
