# Parts of the Spice Bazaar

```mermaid
flowchart LR
  shops[bazaar-shops.ts<br/>one shop of each trade] --> arm[bazaar-arm.ts<br/>vaulted street, roofs, side gates]
  faces[faces.ts<br/>quad that looks to a point] --> arm
  gate[bazaar-gate.ts<br/>heads with the rooms above, crossing] --> C[misir-carsisi]
  arm --> C
```

- `SECTION` in `bazaar-arm.ts` holds the cross-section: 7.2 m street, shops 4 m deep, small outer shops up to 12.4 m from the axis.
- A shop front lies in the plane z = 0 and looks to −Z. Each trade is one instanced part, so a new shop costs triangles but no draw call; a new trade costs one draw call.
- Outside `lod 0` nothing of the interior is drawn and the gates are closed with dark glass.
