import { useDroppable } from "@dnd-kit/core";
import Card from "./Card";
import { Card as CardType } from "../game/types";
import { tableauPileLabel } from "../game/labels";

interface TableauPileProps {
  cards: CardType[];
  pileIndex: number;
  onCardClick?: (cardIndex: number) => void;
  onCardDoubleClick?: (cardIndex: number) => void;
  /** A click or tap on the pile when it has no cards. */
  onEmptyClick?: () => void;
  /** Keyboard activation (Enter or Space) of one of the pile's cards. */
  onCardActivate?: (cardIndex: number) => void;
  /** Keyboard activation (Enter or Space) of the pile itself. */
  onActivate?: () => void;
  /** Index of the selected card in this pile, if it holds the selection. */
  selectedCardIndex?: number;
  isDropTarget?: boolean;
  isHintSource?: boolean;
  isHintTarget?: boolean;
}

const cardStyle = {
  width: "var(--card-w)",
  borderRadius: "var(--card-radius)",
};

export default function TableauPile({
  cards,
  pileIndex,
  onCardClick,
  onCardDoubleClick,
  onEmptyClick,
  onCardActivate,
  onActivate,
  selectedCardIndex,
  isDropTarget,
  isHintSource,
  isHintTarget,
}: TableauPileProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `tableau-${pileIndex}`,
  });

  const isActive = isDropTarget || isOver;
  const isHinted = isHintSource || isHintTarget;

  // Enter or Space on the pile itself (not on one of its cards).
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    onActivate?.();
  };

  return (
    <div
      ref={setNodeRef}
      role="group"
      tabIndex={0}
      aria-label={tableauPileLabel(pileIndex, cards)}
      onKeyDown={handleKeyDown}
      onClick={cards.length === 0 ? onEmptyClick : undefined}
      className={`relative rounded-lg border-2 border-dashed touch-manipulation focus:outline-hidden focus-visible:ring-4 focus-visible:ring-sky-400
                 ${isHinted ? "border-amber-400 bg-amber-400/15" : ""}
                 ${isActive && !isHinted ? "border-green-500 bg-green-500/10" : ""}
                 ${!isActive && !isHinted ? "border-gray-600/50 bg-transparent" : ""}`}
      style={{
        ...cardStyle,
        minHeight: "var(--card-h)",
      }}
    >
      {cards.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-gray-600 text-[10px]">{pileIndex + 1}</span>
        </div>
      )}

      {cards.map((card, index) => (
        <div
          key={card.id}
          className="absolute"
          style={{
            top: `calc(var(--card-overlap) * ${index})`,
            left: 0,
            zIndex: index,
          }}
        >
          <Card
            card={card}
            draggableId={`tableau-${pileIndex}-${index}`}
            onClick={() => onCardClick?.(index)}
            onDoubleClick={() => onCardDoubleClick?.(index)}
            onActivate={() => onCardActivate?.(index)}
            isSelected={selectedCardIndex === index}
          />
        </div>
      ))}
    </div>
  );
}
