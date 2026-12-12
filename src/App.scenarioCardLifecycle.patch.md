### handleDuplicateScenario — جایگزین ساخت `duplicated`:

```ts
const newId = generateLocalId('scen');
const duplicatedBase = onScenarioDuplicated(scenario, newId);
const duplicated: Scenario = {
  ...duplicatedBase,
  name: `${scenario.name} (کپی)`,
  isBuiltIn: false,
  updatedAt: Date.now(),
};
```

(نیازی به deepCloneTier جدا نیست اگر `onScenarioDuplicated` roles را map کرده؛ rules را همچنان می‌توانید spread کنید.)

### handleSaveScenario — سناریوی جدید:

```ts
const exists = prev.some((s) => s.id === saved.id);
const toStore = exists ? saved : onScenarioCreated(saved);
```
