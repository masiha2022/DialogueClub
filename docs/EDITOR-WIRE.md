## ScenarioEditorScreen

بعد از فیلد tagline / visualTheme:

```tsx
import { ScenarioCardImageFields } from '../scenarios/ScenarioCardImageFields';

<ScenarioCardImageFields
  scenarioId={draft.id || 'new-scenario'}
  backImage={draft.roleCardBackImage}
  onChangeBack={(v) => setDraft((d) => ({ ...d, roleCardBackImage: v }))}
/>
```

## RoleEditModal

```tsx
import { RoleCardFaceField } from './RoleCardFaceField';

<RoleCardFaceField
  scenarioId={scenarioId}
  roleName={name}
  roleId={role.id}
  cardFaceImage={cardFaceImage}
  onChange={setCardFaceImage}
/>
```

و در save: `cardFaceImage` را داخل `RoleDefinition` بنویسید.

## RoleReveal / FreePick

```tsx
import { defaultFaceForRole } from '../../utils/scenarioCardAssets';

const face = defaultFaceForRole(scenarioId, role);
// if face: <img src={face} /> only, no text overlay on card
// back: session scenario.roleCardBackImage || scenarioCardBackPath(scenarioId)
```
