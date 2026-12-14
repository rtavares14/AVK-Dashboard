import type { ReactNode } from 'react'
import type { BinMarker } from '../../scene/BinOverlay.tsx'
import type { PlacementStock } from '../../state/usePlacementStock.ts'
import { itemsInBin, type useScenarios } from '../../state/useScenarios.ts'
import { MovePopup, PickedPopup } from './BinMovePopups.tsx'
import { MoveToast } from './MoveToast.tsx'

type Scenarios = ReturnType<typeof useScenarios>

export interface BinEditView {
  markers: BinMarker[]
  popup: { binCode: string; content: ReactNode } | null
  overlay: ReactNode
  fade: boolean
}

export function binEditView(
  scenarios: Scenarios,
  stock: PlacementStock,
): BinEditView {
  const { detail, editing, source, target, lastMove } = scenarios
  if (!editing || !detail) {
    return { markers: [], popup: null, overlay: null, fade: false }
  }

  if (!source) {
    if (!lastMove) {
      return { markers: [], popup: null, overlay: null, fade: false }
    }
    const swap = lastMove.mode === 'swap'
    return {
      markers: [
        {
          binCode: lastMove.fromBinCode,
          label: `${swap ? 'Swapped' : 'Moved from'} ${lastMove.fromBinCode}`,
          tone: 'from',
        },
        {
          binCode: lastMove.toBinCode,
          label: `${swap ? 'Swapped' : 'Moved to'} · ${lastMove.toBinCode}`,
          tone: 'to',
        },
      ],
      popup: null,
      overlay: (
        <MoveToast
          key={lastMove.id}
          move={lastMove}
          busy={scenarios.busy}
          onUndo={() => void scenarios.undoLast()}
        />
      ),
      fade: false,
    }
  }

  const sourceItems = itemsInBin(detail, source.binCode)
  const fromMarker: BinMarker = {
    binCode: source.binCode,
    label: `From · ${source.binCode}`,
    tone: 'from',
  }

  if (!target) {
    return {
      markers: [fromMarker],
      popup: {
        binCode: source.binCode,
        content: (
          <PickedPopup
            binCode={source.binCode}
            items={sourceItems}
            chosen={source.itemNos}
            stock={stock}
            onToggle={scenarios.toggleItem}
            onToggleAll={scenarios.toggleAllItems}
            onClose={scenarios.cancel}
          />
        ),
      },
      overlay: null,
      fade: false,
    }
  }

  return {
    markers: [
      fromMarker,
      { binCode: target, label: `To · ${target}`, tone: 'to' },
    ],
    popup: {
      binCode: target,
      content: (
        <MovePopup
          fromBinCode={source.binCode}
          toBinCode={target}
          moving={sourceItems.filter((entry) =>
            source.itemNos.includes(entry.itemNo),
          )}
          targetItems={itemsInBin(detail, target)}
          stock={stock}
          mode={scenarios.mode}
          busy={scenarios.busy}
          onChangeMode={scenarios.setMode}
          onCancel={scenarios.cancel}
          onConfirm={() => void scenarios.confirmMove()}
        />
      ),
    },
    overlay: null,
    fade: true,
  }
}
