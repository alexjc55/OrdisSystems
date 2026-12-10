import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronUp, Eye, EyeOff, GripVertical } from "lucide-react";
import type { HomeBlockId } from "@shared/home-blocks";

export interface HomeBlocksVisibility {
  showSpecialOffers: boolean;
  showAboutUs: boolean;
  showInfoBlocks: boolean;
  showBottomBanners: boolean;
}

interface HomeBlocksEditorProps {
  order: HomeBlockId[];
  visibility: HomeBlocksVisibility;
  onOrderChange: (nextOrder: HomeBlockId[]) => void;
  onToggleVisibility: (blockId: Exclude<HomeBlockId, "categories">) => void;
  adminT: (key: string) => string;
  isRTL?: boolean;
}

function BlockWireframe({ blockId, visible }: { blockId: HomeBlockId; visible: boolean }) {
  const opacity = visible ? "opacity-100" : "opacity-40";
  switch (blockId) {
    case "categories":
      return (
        <div className={`w-16 h-11 rounded-md border border-gray-200 bg-gray-50 p-1 grid grid-cols-3 gap-1 shrink-0 ${opacity}`}>
          <div className="rounded-sm bg-orange-300/80" />
          <div className="rounded-sm bg-orange-200/80" />
          <div className="rounded-sm bg-orange-300/80" />
          <div className="rounded-sm bg-orange-200/80" />
          <div className="rounded-sm bg-orange-300/80" />
          <div className="rounded-sm bg-orange-200/80" />
        </div>
      );
    case "special_offers":
      return (
        <div className={`w-16 h-11 rounded-md border border-amber-200 bg-amber-50/70 p-1 flex flex-col gap-1 shrink-0 ${opacity}`}>
          <div className="h-1.5 w-8 rounded bg-amber-400/80" />
          <div className="flex-1 grid grid-cols-3 gap-1">
            <div className="rounded-sm bg-white border border-amber-200" />
            <div className="rounded-sm bg-white border border-amber-200" />
            <div className="rounded-sm bg-white border border-amber-200" />
          </div>
        </div>
      );
    case "about_us":
      return (
        <div className={`w-16 h-11 rounded-md border border-emerald-200 bg-emerald-50/50 p-1 grid grid-cols-5 gap-1 items-center shrink-0 ${opacity}`}>
          <div className="col-span-3 space-y-1">
            <div className="h-1.5 w-7 rounded bg-emerald-500/80" />
            <div className="h-1 w-full rounded bg-gray-300" />
            <div className="h-1 w-4/5 rounded bg-gray-300" />
          </div>
          <div className="col-span-2 h-full rounded-sm bg-emerald-300/70" />
        </div>
      );
    case "info_blocks":
      return (
        <div className={`w-16 h-11 rounded-md border border-blue-200 bg-blue-50/60 p-1 grid grid-cols-2 gap-1 shrink-0 ${opacity}`}>
          <div className="rounded-sm bg-white border border-blue-200" />
          <div className="rounded-sm bg-white border border-blue-200" />
          <div className="col-span-2 rounded-sm bg-white border border-blue-200" />
        </div>
      );
    case "bottom_banners":
      return (
        <div className={`w-16 h-11 rounded-md border border-purple-200 bg-purple-50/60 p-1 grid grid-cols-2 gap-1 shrink-0 ${opacity}`}>
          <div className="rounded-sm bg-purple-300/75" />
          <div className="rounded-sm bg-purple-200/85" />
        </div>
      );
  }
}

function SortableBlockRow({
  blockId,
  index,
  total,
  isVisible,
  canToggle,
  title,
  description,
  onMove,
  onToggle,
  adminT,
}: {
  blockId: HomeBlockId;
  index: number;
  total: number;
  isVisible: boolean;
  canToggle: boolean;
  title: string;
  description: string;
  onMove: (index: number, direction: -1 | 1) => void;
  onToggle?: () => void;
  adminT: (key: string) => string;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: blockId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-block-id={blockId}
      className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
        isDragging
          ? "border-primary bg-primary/5 shadow-md"
          : isVisible
          ? "border-gray-200 bg-white hover:border-gray-300"
          : "border-dashed border-gray-200 bg-gray-50/70"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        style={{ touchAction: "none" }}
        className="cursor-grab active:cursor-grabbing p-1.5 text-gray-400 hover:text-gray-700 rounded-lg touch-none shrink-0"
        aria-label={`${adminT("themes.dragBlock")}: ${title}`}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <BlockWireframe blockId={blockId} visible={isVisible} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`text-sm font-semibold truncate ${isVisible ? "text-gray-900" : "text-gray-400 line-through"}`}>
            {title}
          </span>
          {!canToggle && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
              {adminT("themes.alwaysVisible")}
            </Badge>
          )}
        </div>
        <p className="text-xs text-gray-500 truncate">{description}</p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={index === 0}
          onClick={() => onMove(index, -1)}
          className="h-7 w-7 p-0 text-gray-500 hover:text-gray-900 disabled:opacity-30"
          aria-label={`${adminT("themes.moveBlockUp")}: ${title}`}
        >
          <ChevronUp className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={index === total - 1}
          onClick={() => onMove(index, 1)}
          className="h-7 w-7 p-0 text-gray-500 hover:text-gray-900 disabled:opacity-30"
          aria-label={`${adminT("themes.moveBlockDown")}: ${title}`}
        >
          <ChevronDown className="h-4 w-4" />
        </Button>

        {canToggle && onToggle && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onToggle}
            aria-pressed={isVisible}
            aria-label={`${title}: ${isVisible ? adminT("themes.blockVisible") : adminT("themes.blockHidden")}`}
            className={`h-8 w-8 p-0 ${
              isVisible
                ? "text-green-600 hover:text-green-700 hover:bg-green-50"
                : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"
            }`}
          >
            {isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </Button>
        )}
      </div>
    </div>
  );
}

export function HomeBlocksEditor({
  order,
  visibility,
  onOrderChange,
  onToggleVisibility,
  adminT,
  isRTL = false,
}: HomeBlocksEditorProps) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const meta: Record<HomeBlockId, { title: string; description: string; isVisible: boolean; canToggle: boolean }> = {
    categories: {
      title: adminT("themes.homeBlockCategories"),
      description: adminT("themes.homeBlockCategoriesDesc"),
      isVisible: true,
      canToggle: false,
    },
    special_offers: {
      title: adminT("themes.specialOffers"),
      description: adminT("themes.specialOffersDescription"),
      isVisible: visibility.showSpecialOffers,
      canToggle: true,
    },
    about_us: {
      title: adminT("themes.aboutUsBlock"),
      description: adminT("themes.aboutUsBlockDescription"),
      isVisible: visibility.showAboutUs,
      canToggle: true,
    },
    info_blocks: {
      title: adminT("themes.infoBlocks"),
      description: adminT("themes.infoBlocksDescription"),
      isVisible: visibility.showInfoBlocks,
      canToggle: true,
    },
    bottom_banners: {
      title: adminT("themes.showBottomBanners"),
      description: adminT("themes.showBottomBannersDescription"),
      isVisible: visibility.showBottomBanners,
      canToggle: true,
    },
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = order.indexOf(active.id as HomeBlockId);
    const newIndex = order.indexOf(over.id as HomeBlockId);
    if (oldIndex !== -1 && newIndex !== -1) {
      onOrderChange(arrayMove(order, oldIndex, newIndex));
    }
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    onOrderChange(arrayMove(order, index, target));
  };

  const visibleOrdered = order.filter((id) => meta[id].isVisible);

  return (
    <div className="space-y-4" dir={isRTL ? "rtl" : "ltr"}>
      <div>
        <h4 className="text-sm font-semibold text-gray-800">{adminT("themes.homeBlocksOrderTitle")}</h4>
        <p className="text-xs text-gray-500 mt-0.5">{adminT("themes.homeBlocksOrderDesc")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Sortable block cards */}
        <div className="lg:col-span-8 space-y-2">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={order} strategy={verticalListSortingStrategy}>
              {order.map((blockId, idx) => {
                const item = meta[blockId];
                return (
                  <SortableBlockRow
                    key={blockId}
                    blockId={blockId}
                    index={idx}
                    total={order.length}
                    isVisible={item.isVisible}
                    canToggle={item.canToggle}
                    title={item.title}
                    description={item.description}
                    onMove={handleMove}
                    onToggle={
                      blockId === "categories"
                        ? undefined
                        : () => onToggleVisibility(blockId)
                    }
                    adminT={adminT}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        </div>

        {/* Live draft mini-page preview */}
        <div className="lg:col-span-4 rounded-xl border border-gray-200 bg-gray-50/90 p-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            {adminT("themes.homeBlocksPreview")}
          </p>
          <div className="rounded-lg border border-gray-200 bg-white p-2 space-y-1.5 shadow-inner">
            <div className="px-2 py-1.5 rounded bg-gray-100 text-[11px] font-medium text-gray-500 text-center">
              {adminT("themes.fixedHeaderLabel")}
            </div>
            {visibleOrdered.map((id, i) => (
              <div
                key={id}
                className="flex items-center gap-2 px-2 py-1.5 rounded border border-gray-200/80 bg-gray-50/70 text-xs font-medium text-gray-800"
              >
                <span className="text-[10px] font-bold text-gray-400 w-3.5 tabular-nums">{i + 1}.</span>
                <span className="truncate">{meta[id].title}</span>
              </div>
            ))}
            <div className="px-2 py-1.5 rounded bg-gray-100 text-[11px] font-medium text-gray-500 text-center">
              {adminT("themes.fixedFooterLabel")}
            </div>
          </div>
        </div>
      </div>

      {/* Hidden inputs for form submission compatibility */}
      <input type="hidden" name="homeBlockOrder" value={JSON.stringify(order)} />
      <input type="hidden" name="showAboutUs" value={visibility.showAboutUs ? "true" : "false"} />
      <input type="hidden" name="showInfoBlocks" value={visibility.showInfoBlocks ? "true" : "false"} />
      <input type="hidden" name="showSpecialOffers" value={visibility.showSpecialOffers ? "true" : "false"} />
      <input type="hidden" name="showBottomBanners" value={visibility.showBottomBanners ? "true" : "false"} />
    </div>
  );
}
