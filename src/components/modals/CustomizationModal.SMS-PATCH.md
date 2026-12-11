# Patch notes for CustomizationModal.tsx

Do **not** replace the whole file. Apply these two small edits.

## Edit A — import (near other component imports)

Find a block similar to:

```tsx
import { CafeColumnIcon } from '../CafeColumnIcon';
```

Add after component imports:

```tsx
import { SmsDeliveryModePanel } from '../settings/SmsDeliveryModePanel';
```

## Edit B — render panel at start of game tab

Find:

```tsx
{activeTab === 'game' && (
  <>
```

Immediately after the opening fragment, insert:

```tsx
            <SmsDeliveryModePanel
              hapticEnabled={preferences.hapticFeedbackEnabled}
              onModeChanged={(_mode, label) => {
                setAudioStatusMsg(`حالت پیامک: ${label}`);
              }}
              className="mb-1 pb-3"
            />
```

Keep the rest of the game tab unchanged.
