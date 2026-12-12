# QA and Release Checks (3D)

## Automated Checks

```sh
npm test
npm run build
```

With the dev server running on port 5173:

```sh
npx playwright test browser3d.spec.ts
```

## Manual WebGL & Visual Checklist

- [ ] **45° Diorama Readability**: Hero is always clearly visible behind walls (Auto Wall-Cutaway fades foreground walls cleanly).
- [ ] **3-Floor Transitions**: Running down stairs and escalators from Tầng 3 → Tầng 2 → Tầng 1 smoothly fades upper floors and transitions camera height.
- [ ] **Vaulting & Door Slam**: Vaulting over VIP sofas/tables/ropes clears the obstacle smoothly; slamming a door visibly swings it shut and stalls a chasing pursuer.
- [ ] **Realistic PBR Lighting**: Marble floors reflect neon accents; Guard's SpotLight casts real shadows; Blackout (`Cúp điện`) turns off room lights leaving only the phone LED and glowing `EXIT`.
- [ ] **Performance**: ≥ 60 FPS on Desktop (`1280×800`), ≥ 30 FPS on Mobile (`390×844` / `844×390`).
- [ ] **Escape Receipt**: Clicking `Lưu hóa đơn 📸` downloads a crisp PNG receipt without errors.
