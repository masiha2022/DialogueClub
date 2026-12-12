به `package.json` اضافه کنید:

```json
{
  "scripts": {
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "hygiene": "node scripts/repo-hygiene.mjs",
    "check:all": "npm run format:check && npm run check && npm run hygiene"
  }
}
```

و devDependency: `prettier`
