import { useDroppable } from "@dnd-kit/core";
import Card from "./Card";
import { Card as CardType } from "../game/types";
import { wasteLabel } from "../game/labels";

interface WastePileProps {
  cards: CardType[];
  onClick?: () => void;
  onDoubleClick?: () => void;
  /** Keyboard activation (Enter or Space) of the pile or its top card. */
  onActivate?: () => void;
  isSelected?: boolean;
  isDropTarget?: boolean;
  isHinted?: boolean;
}

const cardStyle = {
  width: "var(--card-w)",
  height: "var(--card-h)",
  borderRadius: "var(--card-radius)",
};

export default function WastePile({
  cards,
  onClick,
  onDoubleClick,
  onActivate,
  isSelected,
  isDropTarget,
  isHinted,
}: WastePileProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: "waste",
  });

  const isActive = isDropTarget || isOver;
  const topCard = cards.length > 0 ? cards[cards.length - 1] : null;

  // Enter or Space on the pile itself (not on one of its cards).
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    onActivate?.();
  };

  // The pile alone takes the click. If its card took it as well, one tap would act twice.
  return (
    <div
      ref={setNodeRef}
      data-testid="waste-pile"
      role="group"
      tabIndex={0}
      aria-label={wasteLabel(cards)}
      onKeyDown={handleKeyDown}
      data-count={cards.length}
      className={`relative rounded-lg border-2 border-dashed touch-manipulation focus:outline-hidden focus-visible:ring-4 focus-visible:ring-sky-400
                 ${isHinted ? "border-amber-400 bg-amber-400/20 shadow-lg shadow-amber-400/40 animate-pulse" : ""}
                 ${isActive && !isHinted ? "border-green-500 bg-green-500/10" : ""}
                 ${!isActive && !isHinted ? "border-gray-600 bg-gray-800/50" : ""}
                 flex items-center justify-center cursor-pointer`}
      style={cardStyle}
      onClick={onClick}
    >
      {topCard ? (
        <Card
          card={topCard}
          draggableId="waste"
          onDoubleClick={onDoubleClick}
          onActivate={onActivate}
          isSelected={isSelected}
        />
      ) : (
        <span className="text-gray-500 text-[10px]">Waste</span>
      )}
    </div>
  );
}
