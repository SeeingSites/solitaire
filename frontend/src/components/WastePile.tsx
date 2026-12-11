import { useDroppable } from "@dnd-kit/core";
import Card from "./Card";
import { Card as CardType } from "../game/types";

interface WastePileProps {
  cards: CardType[];
  onClick?: () => void;
  onDoubleClick?: () => void;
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
  isDropTarget,
  isHinted,
}: WastePileProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: "waste",
  });

  const isActive = isDropTarget || isOver;
  const topCard = cards.length > 0 ? cards[cards.length - 1] : null;

  return (
    <div
      ref={setNodeRef}
      data-testid="waste-pile"
      data-count={cards.length}
      className={`relative rounded-lg border-2 border-dashed touch-manipulation
                 ${isHinted ? "border-amber-400 bg-amber-400/20 shadow-lg shadow-amber-400/40 animate-pulse" : ""}
                 ${isActive && !isHinted ? "border-green-500 bg-green-500/10" : ""}
                 ${!isActive && !isHinted ? "border-gray-600 bg-gray-800/50" : ""}
                 flex items-center justify-center cursor-pointer`}
      style={cardStyle}
      onClick={onClick}
    >
      {topCard ? (
        <Card card={topCard} draggableId="waste" onClick={onClick} onDoubleClick={onDoubleClick} />
      ) : (
        <span className="text-gray-500 text-[10px]">Waste</span>
      )}
    </div>
  );
}
