## AppPreferences

```ts
scenarioCardImagesEnabled: boolean; // default false
```

## App.tsx lifecycle

```ts
import { onScenarioCreated, onScenarioDeleted, onScenarioDuplicated } from './utils/scenarioCardAssets';

// new save
const toStore = exists ? saved : onScenarioCreated(saved);

// delete
setScenarios(prev => prev.filter(s => s.id !== scenarioId));

// duplicate
const newId = generateLocalId('scen');
const duplicated = {
  ...onScenarioDuplicated(scenario, newId),
  name: `${scenario.name} (کپی)`,
  isBuiltIn: false,
  updatedAt: Date.now(),
};
```

## Settings + game header

```tsx
<CardImagesPrefToggle
  enabled={preferences.scenarioCardImagesEnabled}
  onChange={(v) => onUpdatePreferences({ ...preferences, scenarioCardImagesEnabled: v })}
/>
// compact on game header:
<CardImagesPrefToggle compact enabled={...} onChange={...} />
```
