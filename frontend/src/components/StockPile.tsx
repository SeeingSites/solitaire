import { stockLabel } from "../game/labels";

interface StockPileProps {
  count: number;
  onClick?: () => void;
  isHinted?: boolean;
}

const cardStyle = {
  width: "var(--card-w)",
  height: "var(--card-h)",
  borderRadius: "var(--card-radius)",
};

const innerStyle = {
  width: "calc(var(--card-w) - 8px)",
  height: "calc(var(--card-h) - 8px)",
  borderRadius: "calc(var(--card-radius) - 2px)",
};

export default function StockPile({ count, onClick, isHinted }: StockPileProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onClick?.();
  };

  return (
    <div
      data-testid="stock-pile"
      role="button"
      tabIndex={0}
      aria-label={stockLabel(count)}
      onKeyDown={handleKeyDown}
      className={`relative border-2 ${isHinted ? "border-amber-400 ring-4 ring-amber-400/50" : "border-gray-600"} touch-manipulation focus:outline-hidden focus-visible:ring-4 focus-visible:ring-sky-400
                 ${count > 0 ? "bg-gradient-to-br from-blue-800 to-blue-900 cursor-pointer hover:shadow-lg active:scale-95" : "bg-gray-800/50"}
                 flex items-center justify-center transition-all duration-150`}
      style={cardStyle}
      onClick={onClick}
    >
      {count > 0 ? (
        <>
          <div
            className="rounded-sm border border-blue-600 flex items-center justify-center"
            style={innerStyle}
          >
            <span className="text-blue-400" style={{ fontSize: "var(--card-font-center)" }}>
              ♠
            </span>
          </div>
          <div
            data-testid="stock-count"
            className="absolute -bottom-1 -right-1 bg-blue-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full"
          >
            {count}
          </div>
        </>
      ) : (
        <span className="text-gray-500 text-[10px]">Empty</span>
      )}
    </div>
  );
}
