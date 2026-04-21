// CanvasField.tsx
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useDrop } from 'react-dnd';
import { ItemTypes } from './ItemTypes';

// Типы для компонентов схемы
export interface CircuitComponent {
    id: string;
    type: string;
    x: number;
    y: number;
    label: string;
    value?: string | number;
    rotation?: number;
}

export interface Pin {
    id: string;
    x: number;
    y: number;
    side: 'left' | 'right' | 'top' | 'bottom';
}

export interface Wire {
    id: string;
    startComponentId: string;
    startPinId: string;
    endComponentId: string;
    endPinId: string;
}

interface CanvasFieldProps {
    wires?: Wire[];
    onWireCreate?: (wire: Wire) => void;
    onWireDelete?: (wireId: string) => void;
    wireMode?: boolean;
    onWireModeChange?: (enabled: boolean) => void;
    components?: CircuitComponent[];
    onComponentDrop?: (component: CircuitComponent, position: { x: number; y: number }) => void;
    onComponentMove?: (componentId: string, position: { x: number; y: number }) => void;
    onComponentsMove?: (moves: Array<{ id: string; position: { x: number; y: number } }>) => void;
    onComponentSelect?: (componentId: string | null) => void;
    onComponentsSelect?: (componentIds: string[]) => void;
    selectedComponentId?: string | null;
    selectedComponentIds?: string[];
    mmToPixels?: number;
    snapToGrid?: boolean;
    showGrid?: boolean;
    zoom?: number;
}

const CanvasField: React.FC<CanvasFieldProps> = ({
    components = [],
    wires = [],
    onComponentDrop,
    onComponentMove,
    onComponentsMove,
    onComponentSelect,
    onComponentsSelect,
    onWireCreate,
    onWireDelete,
    selectedComponentId = null,
    selectedComponentIds: externalSelectedIds = [],
    mmToPixels = 2,
    snapToGrid: externalSnapToGrid = true,
    showGrid: externalShowGrid = true,
    zoom: externalZoom,
    wireMode = false,
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [draggingComponents, setDraggingComponents] = useState<CircuitComponent[]>([]);
    const [dragStartPositions, setDragStartPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [internalZoom, setInternalZoom] = useState(1);
    const [selectionRect, setSelectionRect] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
    const [isSelecting, setIsSelecting] = useState(false);
    const [contextMenuPosition, setContextMenuPosition] = useState<{ x: number; y: number } | null>(null);
    const [wireStart, setWireStart] = useState<{ componentId: string; pinId: string } | null>(null);
    const [wireEnd, setWireEnd] = useState<{ x: number; y: number } | null>(null);

    const zoom = externalZoom !== undefined ? externalZoom : internalZoom;
    const showGrid = externalShowGrid;
    const snapToGrid = externalSnapToGrid;
    const selectedIds = externalSelectedIds.length > 0 ? externalSelectedIds : (selectedComponentId ? [selectedComponentId] : []);

    // Функция для привязки координат к сетке
    const snapToGridFn = useCallback((x: number, y: number) => {
        if (!snapToGrid) return { x, y };
        const gridSize = mmToPixels * zoom;
        return {
            x: Math.round(x / gridSize) * gridSize,
            y: Math.round(y / gridSize) * gridSize,
        };
    }, [mmToPixels, zoom, snapToGrid]);

    // Настройка drop зоны
    const [{ isOver }, drop] = useDrop(() => ({
        accept: ItemTypes.COMPONENT,
        drop: (item: { type: string; label: string; defaultValues: any }, monitor) => {
            const offset = monitor.getClientOffset();
            if (offset && canvasRef.current) {
                const canvasRect = canvasRef.current.getBoundingClientRect();
                const scaleX = canvasRef.current.width / canvasRect.width;
                const scaleY = canvasRef.current.height / canvasRect.height;

                let x = (offset.x - canvasRect.left) * scaleX;
                let y = (offset.y - canvasRect.top) * scaleY;

                const snapped = snapToGridFn(x, y);
                x = snapped.x;
                y = snapped.y;

                const newComponent: CircuitComponent = {
                    id: `${item.type}_${Date.now()}_${Math.random()}`,
                    type: item.type,
                    x: Math.max(mmToPixels * zoom, Math.min(x, canvasRef.current.width - mmToPixels * zoom)),
                    y: Math.max(mmToPixels * zoom, Math.min(y, canvasRef.current.height - mmToPixels * zoom)),
                    label: item.label,
                    value: item.defaultValues?.value,
                };

                onComponentDrop?.(newComponent, { x, y });
            }
            return { dropped: true };
        },
        collect: (monitor) => ({
            isOver: !!monitor.isOver(),
        }),
    }), [onComponentDrop, snapToGridFn, mmToPixels, zoom]);

    // Проверка, находится ли точка внутри компонента
    const isPointInComponent = useCallback((component: CircuitComponent, x: number, y: number) => {
        const pos = snapToGrid ? snapToGridFn(component.x, component.y) : { x: component.x, y: component.y };
        const distance = Math.hypot(pos.x - x, pos.y - y);
        return distance < mmToPixels * zoom * 0.8;
    }, [snapToGrid, snapToGridFn, mmToPixels, zoom]);

    // Поиск компонента под курсором
    const findComponentAtPoint = useCallback((x: number, y: number) => {
        // Ищем в обратном порядке, чтобы верхние компоненты были приоритетнее
        for (let i = components.length - 1; i >= 0; i--) {
            if (isPointInComponent(components[i], x, y)) {
                return components[i];
            }
        }
        return null;
    }, [components, isPointInComponent]);

    // Поиск всех компонентов в выделенной области
    const findComponentsInRect = useCallback((startX: number, startY: number, endX: number, endY: number) => {
        const minX = Math.min(startX, endX);
        const maxX = Math.max(startX, endX);
        const minY = Math.min(startY, endY);
        const maxY = Math.max(startY, endY);

        return components.filter(component => {
            const pos = snapToGrid ? snapToGridFn(component.x, component.y) : { x: component.x, y: component.y };
            return pos.x >= minX && pos.x <= maxX && pos.y >= minY && pos.y <= maxY;
        });
    }, [components, snapToGrid, snapToGridFn]);

    const getComponentPins = useCallback((component: CircuitComponent): Pin[] => {
        const scale = mmToPixels * zoom;
        const pos = snapToGrid ? snapToGridFn(component.x, component.y) : { x: component.x, y: component.y };
        const rotation = component.rotation || 0;

        const sizeByType = () => {
            switch (component.type) {
                case 'resistor':
                    return { width: scale * 0.8, height: scale * 0.5 };
                case 'capacitor':
                    return { width: scale * 0.6, height: scale * 0.6 };
                case 'inductor':
                    return { width: scale * 0.8, height: scale * 0.5 };
                case 'voltageSource':
                case 'powerSupply':
                    return { width: scale * 0.8, height: scale * 0.8 };
                case 'ground':
                    return { width: scale * 0.4, height: scale * 0.4 };
                default:
                    return { width: scale * 0.8, height: scale * 0.6 };
            }
        };

        const size = sizeByType();

        let leftX = pos.x - size.width / 2;
        let leftY = pos.y;
        let rightX = pos.x + size.width / 2;
        let rightY = pos.y;

        if (rotation !== 0) {
            const rad = (rotation * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);

            const rotatePoint = (px: number, py: number) => ({
                x: pos.x + (px - pos.x) * cos - (py - pos.y) * sin,
                y: pos.y + (px - pos.x) * sin + (py - pos.y) * cos,
            });

            const left = rotatePoint(leftX, leftY);
            const right = rotatePoint(rightX, rightY);
            leftX = left.x;
            leftY = left.y;
            rightX = right.x;
            rightY = right.y;
        }

        return [
            { id: `${component.id}-left`, x: leftX, y: leftY, side: 'left' },
            { id: `${component.id}-right`, x: rightX, y: rightY, side: 'right' },
        ];
    }, [mmToPixels, zoom, snapToGrid, snapToGridFn]);

    const getPinPosition = useCallback((componentId: string, pinId: string): { x: number; y: number } | null => {
        const component = components.find(c => c.id === componentId)
            || draggingComponents.find(c => c.id === componentId);
        if (!component) return null;
        const pins = getComponentPins(component);
        const pin = pins.find(p => p.id === pinId);
        return pin ? { x: pin.x, y: pin.y } : null;
    }, [components, draggingComponents, getComponentPins]);

    const findNearestPin = useCallback((x: number, y: number): { componentId: string; pinId: string } | null => {
        interface NearestPin {
            componentId: string;
            pinId: string;
            distance: number;
        }
        let nearestPin: NearestPin | null = null;
        const maxDistance = mmToPixels * zoom * 1.5;

        const allComponents = [...components, ...draggingComponents];
        for (const component of allComponents) {
            const pins = getComponentPins(component);
            for (const pin of pins) {
                const distance = Math.hypot(pin.x - x, pin.y - y);
                if (distance < maxDistance) {
                    if (!nearestPin || distance < nearestPin.distance) {
                        nearestPin = { componentId: component.id, pinId: pin.id, distance };
                    }
                }
            }
        }

        if (!nearestPin) return null;
        return { componentId: nearestPin.componentId, pinId: nearestPin.pinId };
    }, [components, draggingComponents, getComponentPins, mmToPixels, zoom]);

    // Отрисовка сетки
    const drawGrid = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
        if (!showGrid) return;

        const gridSizePx = mmToPixels * zoom;

        ctx.beginPath();
        ctx.strokeStyle = '#d0d0d0';
        ctx.lineWidth = 0.5;

        for (let x = 0; x <= width; x += gridSizePx) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }

        for (let y = 0; y <= height; y += gridSizePx) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }

        const majorGridStep = 5;
        const majorGridSizePx = gridSizePx * majorGridStep;

        ctx.beginPath();
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 1.5;

        for (let x = 0; x <= width; x += majorGridSizePx) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }

        for (let y = 0; y <= height; y += majorGridSizePx) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }

        ctx.font = `${Math.max(8, 10 * zoom)}px Arial`;
        ctx.fillStyle = '#666666';
        ctx.textAlign = 'center';

        for (let x = majorGridSizePx; x <= width; x += majorGridSizePx) {
            const mmValue = Math.round(x / gridSizePx);
            if (mmValue % majorGridStep === 0) {
                ctx.fillText(`${mmValue}`, x, 15 * zoom);
            }
        }

        for (let y = majorGridSizePx; y <= height; y += majorGridSizePx) {
            const mmValue = Math.round(y / gridSizePx);
            if (mmValue % majorGridStep === 0) {
                ctx.fillText(`${mmValue}`, 15 * zoom, y);
            }
        }
    }, [mmToPixels, zoom, showGrid]);

    const drawOrthogonalWire = useCallback((ctx: CanvasRenderingContext2D, startX: number, startY: number, endX: number, endY: number) => {
        ctx.beginPath();
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.moveTo(startX, startY);

        const midX = (startX + endX) / 2;
        ctx.lineTo(midX, startY);
        ctx.lineTo(midX, endY);
        ctx.lineTo(endX, endY);

        ctx.stroke();
    }, []);

    const drawWires = useCallback((ctx: CanvasRenderingContext2D) => {
        wires.forEach(wire => {
            const startPos = getPinPosition(wire.startComponentId, wire.startPinId);
            const endPos = getPinPosition(wire.endComponentId, wire.endPinId);
            if (startPos && endPos) {
                drawOrthogonalWire(ctx, startPos.x, startPos.y, endPos.x, endPos.y);
            }
        });

        if (wireStart && wireEnd) {
            const startPos = getPinPosition(wireStart.componentId, wireStart.pinId);
            if (startPos && wireEnd) {
                ctx.beginPath();
                ctx.strokeStyle = '#4caf50';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 5]);
                ctx.lineCap = 'round';

                const midX = (startPos.x + wireEnd.x) / 2;
                ctx.moveTo(startPos.x, startPos.y);
                ctx.lineTo(midX, startPos.y);
                ctx.lineTo(midX, wireEnd.y);
                ctx.lineTo(wireEnd.x, wireEnd.y);

                ctx.stroke();
                ctx.setLineDash([]);
            }
        }
    }, [wires, wireStart, wireEnd, getPinPosition, drawOrthogonalWire, draggingComponents]);

    // Отрисовка компонентов
    const drawComponents = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawGrid(ctx, canvas.width, canvas.height);

        // Рисуем все компоненты
        components.forEach(component => {
            const position = snapToGrid ? snapToGridFn(component.x, component.y) : { x: component.x, y: component.y };
            const isSelected = selectedIds.includes(component.id);
            const isDragging = draggingComponents.some(dc => dc.id === component.id);

            if (!isDragging) {
                drawComponent(ctx, {
                    ...component,
                    x: position.x,
                    y: position.y,
                }, isSelected);
            }
        });

        // Рисуем перетаскиваемые компоненты поверх
        draggingComponents.forEach(component => {
            const position = snapToGrid ? snapToGridFn(component.x, component.y) : { x: component.x, y: component.y };
            drawComponent(ctx, {
                ...component,
                x: position.x,
                y: position.y,
            }, true);
        });

        // Рисуем прямоугольник выделения
        if (selectionRect) {
            ctx.save();
            ctx.strokeStyle = '#4caf50';
            ctx.fillStyle = 'rgba(76, 175, 80, 0.1)';
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 5]);

            const x = Math.min(selectionRect.startX, selectionRect.endX);
            const y = Math.min(selectionRect.startY, selectionRect.endY);
            const width = Math.abs(selectionRect.endX - selectionRect.startX);
            const height = Math.abs(selectionRect.endY - selectionRect.startY);

            ctx.fillRect(x, y, width, height);
            ctx.strokeRect(x, y, width, height);
            ctx.restore();
        }

        drawWires(ctx);
    }, [components, draggingComponents, selectedIds, drawGrid, snapToGridFn, snapToGrid, selectionRect, drawWires]);

    const drawComponent = (ctx: CanvasRenderingContext2D, component: CircuitComponent, isSelected: boolean) => {
        const { x, y, type, label, value, rotation = 0 } = component;
        const gridSize = mmToPixels * zoom;
        const scale = gridSize;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((rotation * Math.PI) / 180);

        // Добавляем эффект выделения
        if (isSelected) {
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#4caf50';
        }

        switch (type) {
            case 'resistor':
                drawResistor(ctx, scale, isSelected, label, value);
                break;
            case 'capacitor':
                drawCapacitor(ctx, scale, isSelected, label, value);
                break;
            case 'inductor':
                drawInductor(ctx, scale, isSelected, label, value);
                break;
            case 'voltageSource':
            case 'powerSupply':
                drawVoltageSource(ctx, scale, isSelected, label, value);
                break;
            case 'ground':
                drawGround(ctx, scale, isSelected, label);
                break;
            default:
                drawDefaultComponent(ctx, scale, isSelected, label);
        }

        ctx.shadowBlur = 0;
        ctx.restore();

        const pins = [
            { x: x - scale * 0.4, y },
            { x: x + scale * 0.4, y },
        ];

        ctx.fillStyle = '#333';
        pins.forEach(pin => {
            ctx.beginPath();
            ctx.arc(pin.x, pin.y, 4, 0, 2 * Math.PI);
            ctx.fill();
        });
    };

    const drawResistor = (ctx: CanvasRenderingContext2D, scale: number, isSelected: boolean, label: string, value?: string | number) => {
        const width = scale * 0.8;
        const height = scale * 0.25;

        ctx.strokeStyle = isSelected ? '#4caf50' : '#333333';
        ctx.lineWidth = isSelected ? 3 : 2;

        // Выводы
        ctx.beginPath();
        ctx.moveTo(-width - scale * 0.3, 0);
        ctx.lineTo(-width * 0.8, 0);
        ctx.moveTo(width * 0.8, 0);
        ctx.lineTo(width + scale * 0.3, 0);
        ctx.stroke();

        // Зигзаг по ГОСТ 2.728-74
        ctx.beginPath();
        const segments = 6;
        const segmentWidth = width * 1.6 / segments;
        ctx.moveTo(-width * 0.8, 0);
        for (let i = 0; i < segments; i++) {
            const x = -width * 0.8 + segmentWidth * (i + 0.5);
            const y = (i % 2 === 0) ? -height : height;
            ctx.lineTo(x, y);
        }
        ctx.lineTo(width * 0.8, 0);
        ctx.stroke();

        const fontSize = Math.max(8, scale * 0.3);
        ctx.font = `${fontSize}px Arial`;
        ctx.fillStyle = '#333333';
        ctx.fillText(label, -width / 2, -height - fontSize / 2);
        if (value) {
            ctx.font = `${fontSize * 0.8}px Arial`;
            ctx.fillStyle = '#666666';
            ctx.fillText(`${value}`, -width / 2, height + fontSize);
        }
    };

    const drawCapacitor = (ctx: CanvasRenderingContext2D, scale: number, isSelected: boolean, label: string, value?: string | number) => {
        const plateHeight = scale * 0.35;
        const plateWidth = scale * 0.08;

        ctx.strokeStyle = isSelected ? '#4caf50' : '#333333';
        ctx.lineWidth = isSelected ? 3 : 2;

        // Выводы
        ctx.beginPath();
        ctx.moveTo(-scale * 0.5, 0);
        ctx.lineTo(-plateWidth * 2, 0);
        ctx.moveTo(plateWidth * 2, 0);
        ctx.lineTo(scale * 0.5, 0);
        ctx.stroke();

        // Обкладки по ГОСТ 2.728-74
        ctx.beginPath();
        ctx.moveTo(-plateWidth * 2, -plateHeight);
        ctx.lineTo(-plateWidth * 2, plateHeight);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(plateWidth * 2, -plateHeight);
        ctx.lineTo(plateWidth * 2, plateHeight);
        ctx.moveTo(plateWidth * 2, -plateHeight);
        ctx.arc(plateWidth * 2, 0, plateHeight, -Math.PI / 2, Math.PI / 2, true);
        ctx.stroke();

        const fontSize = Math.max(8, scale * 0.3);
        ctx.font = `${fontSize}px Arial`;
        ctx.fillStyle = '#333333';
        ctx.fillText(label, -scale / 2, -plateHeight - fontSize / 2);
        if (value) {
            ctx.font = `${fontSize * 0.8}px Arial`;
            ctx.fillStyle = '#666666';
            ctx.fillText(`${value}`, -scale / 2, plateHeight + fontSize);
        }
    };

    const drawInductor = (ctx: CanvasRenderingContext2D, scale: number, isSelected: boolean, label: string, value?: string | number) => {
        ctx.strokeStyle = isSelected ? '#4caf50' : '#333333';
        ctx.lineWidth = isSelected ? 3 : 2;
        const coilRadius = scale * 0.2;

        // Выводы
        ctx.beginPath();
        ctx.moveTo(-scale * 0.5, 0);
        ctx.lineTo(-scale * 0.35, 0);
        ctx.moveTo(scale * 0.35, 0);
        ctx.lineTo(scale * 0.5, 0);
        ctx.stroke();

        // Катушка по ГОСТ 2.728-74 (полуокружности)
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
            const centerX = i * coilRadius * 0.5;
            ctx.arc(centerX, 0, coilRadius * 0.5, Math.PI / 2, -Math.PI / 2, i < 0);
        }
        ctx.stroke();

        const fontSize = Math.max(8, scale * 0.3);
        ctx.font = `${fontSize}px Arial`;
        ctx.fillStyle = '#333333';
        ctx.fillText(label, -scale / 2, -scale * 0.5);
        if (value) {
            ctx.font = `${fontSize * 0.8}px Arial`;
            ctx.fillStyle = '#666666';
            ctx.fillText(`${value}`, -scale / 2, scale * 0.6);
        }
    };

    const drawVoltageSource = (ctx: CanvasRenderingContext2D, scale: number, isSelected: boolean, label: string, value?: string | number) => {
        ctx.strokeStyle = isSelected ? '#4caf50' : '#333333';
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.fillStyle = '#ffffff';

        // Круг по ГОСТ 2.728-74
        ctx.beginPath();
        ctx.arc(0, 0, scale * 0.35, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();

        // Выводы
        ctx.beginPath();
        ctx.moveTo(0, -scale * 0.35);
        ctx.lineTo(0, -scale * 0.6);
        ctx.moveTo(0, scale * 0.35);
        ctx.lineTo(0, scale * 0.6);
        ctx.stroke();

        const fontSize = scale * 0.35;
        ctx.font = `bold ${fontSize}px Arial`;
        ctx.fillStyle = '#333333';
        ctx.fillText('+', -scale * 0.15, -scale * 0.08);
        ctx.fillText('-', scale * 0.05, scale * 0.2);

        ctx.font = `${fontSize * 0.7}px Arial`;
        ctx.fillStyle = '#333333';
        ctx.fillText(label, -scale / 2, -scale * 0.55);
        if (value) {
            ctx.fillStyle = '#666666';
            ctx.fillText(`${value}`, -scale / 2, scale * 0.65);
        }
    };

    const drawGround = (ctx: CanvasRenderingContext2D, scale: number, isSelected: boolean, label: string) => {
        ctx.strokeStyle = isSelected ? '#4caf50' : '#333333';
        ctx.lineWidth = isSelected ? 3 : 2;

        // Вывод
        ctx.beginPath();
        ctx.moveTo(0, -scale * 0.4);
        ctx.lineTo(0, 0);
        ctx.stroke();

        // Заземление по ГОСТ 2.728-74 (три линии)
        ctx.beginPath();
        ctx.moveTo(-scale * 0.35, 0);
        ctx.lineTo(scale * 0.35, 0);
        ctx.moveTo(-scale * 0.25, scale * 0.1);
        ctx.lineTo(scale * 0.25, scale * 0.1);
        ctx.moveTo(-scale * 0.15, scale * 0.2);
        ctx.lineTo(scale * 0.15, scale * 0.2);
        ctx.stroke();

        const fontSize = Math.max(8, scale * 0.3);
        ctx.font = `${fontSize}px Arial`;
        ctx.fillStyle = '#333333';
        ctx.fillText(label, -scale / 2, -scale * 0.55);
    };

    const drawDefaultComponent = (ctx: CanvasRenderingContext2D, scale: number, isSelected: boolean, label: string) => {
        ctx.strokeStyle = isSelected ? '#4caf50' : '#333333';
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.fillStyle = '#ffffff';

        ctx.fillRect(-scale * 0.4, -scale * 0.3, scale * 0.8, scale * 0.6);
        ctx.strokeRect(-scale * 0.4, -scale * 0.3, scale * 0.8, scale * 0.6);

        const fontSize = Math.max(8, scale * 0.25);
        ctx.font = `${fontSize}px Arial`;
        ctx.fillStyle = '#333333';
        ctx.fillText(label, -scale * 0.3, scale * 0.1);
    };

    // Обработчики мыши для выделения и перетаскивания
    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        if (wireMode) {
            const nearestPin = findNearestPin(x, y);
            if (!nearestPin) return;

            if (!wireStart) {
                setWireStart(nearestPin);
            } else {
                if (wireStart.componentId !== nearestPin.componentId) {
                    const newWire: Wire = {
                        id: `wire_${Date.now()}`,
                        startComponentId: wireStart.componentId,
                        startPinId: wireStart.pinId,
                        endComponentId: nearestPin.componentId,
                        endPinId: nearestPin.pinId,
                    };
                    onWireCreate?.(newWire);
                }
                setWireStart(null);
                setWireEnd(null);
            }
            return;
        }

        const clickedComponent = findComponentAtPoint(x, y);

        // Обработка клика с Shift для множественного выбора
        if (e.shiftKey && clickedComponent) {
            const newSelectedIds = selectedIds.includes(clickedComponent.id)
                ? selectedIds.filter(id => id !== clickedComponent.id)
                : [...selectedIds, clickedComponent.id];
            onComponentsSelect?.(newSelectedIds);
            return;
        }

        if (clickedComponent) {
            // Выделяем компонент и готовимся к перетаскиванию
            if (!selectedIds.includes(clickedComponent.id)) {
                onComponentsSelect?.([clickedComponent.id]);
            }

            const selectedComponentsToDrag = components.filter(c => selectedIds.includes(c.id));
            setDraggingComponents(selectedComponentsToDrag);

            // Сохраняем начальные позиции
            const startPositions = new Map();
            selectedComponentsToDrag.forEach(comp => {
                startPositions.set(comp.id, { x: comp.x, y: comp.y });
            });
            setDragStartPositions(startPositions);
            setDragOffset({ x: x - (snapToGrid ? snapToGridFn(clickedComponent.x, clickedComponent.y).x : clickedComponent.x), y: y - (snapToGrid ? snapToGridFn(clickedComponent.y, clickedComponent.y).y : clickedComponent.y) });
        } else {
            // Начинаем выделение прямоугольником
            if (!e.shiftKey) {
                onComponentsSelect?.([]);
            }
            setIsSelecting(true);
            setSelectionRect({ startX: x, startY: y, endX: x, endY: y });
        }
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        if (wireMode && wireStart) {
            const nearestPin = findNearestPin(x, y);
            if (nearestPin && nearestPin.componentId !== wireStart.componentId) {
                const pinPos = getPinPosition(nearestPin.componentId, nearestPin.pinId);
                if (pinPos) {
                    setWireEnd(pinPos);
                    drawComponents();
                }
            } else {
                const snapped = snapToGrid ? snapToGridFn(x, y) : { x, y };
                setWireEnd(snapped);
                drawComponents();
            }
            return;
        }

        if (draggingComponents.length > 0) {
            // Перетаскивание выбранных компонентов
            const deltaX = x - (dragOffset.x + (snapToGrid ? snapToGridFn(draggingComponents[0].x, draggingComponents[0].y).x : draggingComponents[0].x));
            const deltaY = y - (dragOffset.y + (snapToGrid ? snapToGridFn(draggingComponents[0].y, draggingComponents[0].y).y : draggingComponents[0].y));

            const newDraggingComponents = draggingComponents.map(comp => {
                const startPos = dragStartPositions.get(comp.id);
                if (!startPos) return comp;

                let newX = startPos.x + deltaX;
                let newY = startPos.y + deltaY;

                if (snapToGrid) {
                    const snapped = snapToGridFn(newX, newY);
                    newX = snapped.x;
                    newY = snapped.y;
                }

                const gridSize = mmToPixels * zoom;
                newX = Math.max(gridSize, Math.min(newX, canvas.width - gridSize));
                newY = Math.max(gridSize, Math.min(newY, canvas.height - gridSize));

                return { ...comp, x: newX, y: newY };
            });

            setDraggingComponents(newDraggingComponents);
            drawComponents();
        } else if (isSelecting && selectionRect) {
            // Обновление прямоугольника выделения
            setSelectionRect({ ...selectionRect, endX: x, endY: y });
            drawComponents();
        }
    };

    const handleMouseUp = () => {
        if (draggingComponents.length > 0) {
            // Сохраняем новые позиции для всех перемещенных компонентов
            const moves = draggingComponents.map(comp => ({
                id: comp.id,
                position: { x: comp.x, y: comp.y }
            }));
            onComponentsMove?.(moves);
            setDraggingComponents([]);
            setDragStartPositions(new Map());
        } else if (isSelecting && selectionRect) {
            // Выделяем компоненты в прямоугольнике
            const componentsInRect = findComponentsInRect(
                selectionRect.startX, selectionRect.startY,
                selectionRect.endX, selectionRect.endY
            );

            const newSelectedIds = componentsInRect.map(c => c.id);
            onComponentsSelect?.(newSelectedIds);

            setSelectionRect(null);
            setIsSelecting(false);
        }
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        if (e.ctrlKey && externalZoom === undefined) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            setInternalZoom(prev => Math.max(0.5, Math.min(prev * delta, 3)));
        }
    };

    const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const clickedComponent = findComponentAtPoint(x, y);

        if (clickedComponent) {
            if (!selectedIds.includes(clickedComponent.id)) {
                onComponentsSelect?.([clickedComponent.id]);
            }
            setContextMenuPosition({ x: e.clientX, y: e.clientY });
        }
    };

    // Закрыть контекстное меню
    const closeContextMenu = () => {
        setContextMenuPosition(null);
    };

    // Удалить выбранные компоненты
    const deleteSelectedComponents = () => {
        if (selectedIds.length > 0) {
            selectedIds.forEach(id => {
                onComponentMove?.(id, { x: -1000, y: -1000 }); // Сигнал для удаления
            });
            onComponentsSelect?.([]);
        }
        closeContextMenu();
    };

    // Настройка размеров canvas
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const resizeCanvas = () => {
            const container = canvas.parentElement;
            if (container) {
                canvas.width = container.clientWidth;
                canvas.height = container.clientHeight;
                drawComponents();
            }
        };

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        return () => window.removeEventListener('resize', resizeCanvas);
    }, [drawComponents]);

    // Перерисовка при изменениях
    useEffect(() => {
        drawComponents();
    }, [drawComponents, zoom, showGrid, snapToGrid, components, selectedIds]);

    return (
        <>
            <div
                ref={(node) => {
                    drop(node);
                }}
                style={{
                    width: '100%',
                    height: '100%',
                    position: 'relative',
                    backgroundColor: '#fafafa',
                    border: isOver ? '2px solid #4caf50' : '1px solid #ddd',
                    borderRadius: '4px',
                    overflow: 'hidden',
                }}
            >
                <canvas
                    ref={canvasRef}
                    style={{
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        cursor: wireMode ? 'crosshair' : (draggingComponents.length > 0 ? 'grabbing' : 'crosshair'),
                    }}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    onWheel={handleWheel}
                    onContextMenu={handleContextMenu}
                    onClick={closeContextMenu}
                />
                <div style={{
                    position: 'absolute',
                    bottom: 10,
                    right: 10,
                    backgroundColor: 'rgba(255, 255, 255, 0.9)',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: '1px solid #ddd',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                    zIndex: 10,
                    pointerEvents: 'none',
                }}>
                    {wireMode ? (wireStart ? '🔗 Click another pin to connect' : '🔗 Click a pin to start wire') : (
                        <>
                            {showGrid && `📏 1мм = ${Math.round(mmToPixels * zoom)}px | `}
                            🔍 {Math.round(zoom * 100)}% |
                            {snapToGrid && ' ✓ Snap'} |
                            📦 {selectedIds.length} selected
                        </>
                    )}
                </div>
            </div>

            {/* Контекстное меню */}
            {contextMenuPosition && (
                <div
                    style={{
                        position: 'fixed',
                        top: contextMenuPosition.y,
                        left: contextMenuPosition.x,
                        backgroundColor: 'white',
                        border: '1px solid #ccc',
                        borderRadius: '4px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                        zIndex: 1000,
                        minWidth: '150px',
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div
                        style={{
                            padding: '8px 12px',
                            cursor: 'pointer',
                            borderBottom: '1px solid #eee',
                            fontSize: '12px',
                        }}
                        onClick={deleteSelectedComponents}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f0f0f0'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                    >
                        🗑️ Delete {selectedIds.length > 1 ? `(${selectedIds.length})` : ''}
                    </div>
                    <div
                        style={{
                            padding: '8px 12px',
                            cursor: 'pointer',
                            fontSize: '12px',
                        }}
                        onClick={closeContextMenu}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f0f0f0'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
                    >
                        Cancel
                    </div>
                </div>
            )}
        </>
    );
};

export default CanvasField;