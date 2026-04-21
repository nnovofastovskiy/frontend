// App.tsx
import React, { useState, useCallback } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import CanvasField, { type CircuitComponent, type Wire } from './components/CanvasField';
import ComponentLibrary from './components/ComponentLibrary';

// Тип для истории действий (для undo/redo)
interface HistoryState {
    components: CircuitComponent[];
    wires: Wire[];
    timestamp: number;
}

function App() {
    const [components, setComponents] = useState<CircuitComponent[]>([]);
    const [wires, setWires] = useState<Wire[]>([]);
    const [wireMode, setWireMode] = useState(false);
    const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
    const [history, setHistory] = useState<HistoryState[]>([{ components: [], wires: [], timestamp: Date.now() }]);
    const [historyIndex, setHistoryIndex] = useState(0);
    const [showGrid, setShowGrid] = useState(true);
    const [snapToGrid, setSnapToGrid] = useState(true);
    const [mmToPixels, setMmToPixels] = useState(10);
    const [zoom, setZoom] = useState(1);
    const [selectedComponentIds, setSelectedComponentIds] = useState<string[]>([]);

    // Сохранение состояния в историю
    const saveToHistory = useCallback((newComponents: CircuitComponent[]) => {
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push({
            components: JSON.parse(JSON.stringify(newComponents)),
            wires: JSON.parse(JSON.stringify(wires)),
            timestamp: Date.now(),
        });
        setHistory(newHistory);
        setHistoryIndex(newHistory.length - 1);
    }, [history, historyIndex, wires]);

    const handleWireCreate = useCallback((wire: Wire) => {
        setWires(prev => {
            const newWires = [...prev, wire];
            return newWires;
        });
    }, []);

    const handleWireDelete = useCallback((wireId: string) => {
        setWires(prev => prev.filter(w => w.id !== wireId));
    }, []);

    // Обработчик добавления компонента
    const handleComponentDrop = useCallback((component: CircuitComponent, _position: { x: number; y: number }) => {
        setComponents(prev => {
            const newComponents = [...prev, component];
            saveToHistory(newComponents);
            return newComponents;
        });
    }, [saveToHistory]);

    const handleComponentsSelect = useCallback((ids: string[]) => {
        setSelectedComponentIds(ids);
    }, []);

    const handleComponentsMove = useCallback((moves: Array<{ id: string; position: { x: number; y: number } }>) => {
        setComponents(prev => {
            const newComponents = [...prev];
            moves.forEach(move => {
                const index = newComponents.findIndex(c => c.id === move.id);
                if (index !== -1) {
                    newComponents[index] = { ...newComponents[index], x: move.position.x, y: move.position.y };
                }
            });
            saveToHistory(newComponents);
            return newComponents;
        });
    }, [saveToHistory]);

    // Обработчик перемещения компонента
    const handleComponentMove = useCallback((componentId: string, position: { x: number; y: number }) => {
        setComponents(prev => {
            const newComponents = prev.map(comp =>
                comp.id === componentId ? { ...comp, x: position.x, y: position.y } : comp
            );
            saveToHistory(newComponents);
            return newComponents;
        });
    }, [saveToHistory]);

    // Обработчик выбора компонента
    const handleComponentSelect = useCallback((componentId: string | null) => {
        console.log(componentId);

        setSelectedComponentId(componentId);
    }, []);

    // Обработчик удаления выбранного компонента
    const handleDeleteSelected = useCallback(() => {
        if (selectedComponentId) {
            setComponents(prev => {
                const newComponents = prev.filter(comp => comp.id !== selectedComponentId);
                saveToHistory(newComponents);
                return newComponents;
            });
            setSelectedComponentId(null);
        }
    }, [selectedComponentId, saveToHistory]);

    // Undo
    const handleUndo = useCallback(() => {
        if (historyIndex > 0) {
            const newIndex = historyIndex - 1;
            setHistoryIndex(newIndex);
            setComponents(JSON.parse(JSON.stringify(history[newIndex].components)));
            setWires(JSON.parse(JSON.stringify(history[newIndex].wires)));
            setSelectedComponentId(null);
        }
    }, [history, historyIndex]);

    // Redo
    const handleRedo = useCallback(() => {
        if (historyIndex < history.length - 1) {
            const newIndex = historyIndex + 1;
            setHistoryIndex(newIndex);
            setComponents(JSON.parse(JSON.stringify(history[newIndex].components)));
            setWires(JSON.parse(JSON.stringify(history[newIndex].wires)));
            setSelectedComponentId(null);
        }
    }, [history, historyIndex]);

    // Очистка поля
    const handleClear = useCallback(() => {
        if (window.confirm('Are you sure you want to clear all components?')) {
            setComponents([]);
            setWires([]);
            saveToHistory([]);
            setSelectedComponentId(null);
        }
    }, [saveToHistory]);

    // Экспорт схемы в JSON
    const handleExport = useCallback(() => {
        const exportData = {
            components,
            wires,
            version: '1.0',
            exportDate: new Date().toISOString(),
            settings: { mmToPixels, snapToGrid, showGrid }
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);

        const exportFileDefaultName = `circuit_schema_${Date.now()}.json`;

        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    }, [components, wires, mmToPixels, snapToGrid, showGrid]);

    // Импорт схемы из JSON
    const handleImport = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const content = e.target?.result as string;
                const importData = JSON.parse(content);

                if (importData.components && Array.isArray(importData.components)) {
                    setComponents(importData.components);
                    if (importData.wires) {
                        setWires(importData.wires);
                    }
                    saveToHistory(importData.components);
                    setSelectedComponentId(null);

                    // Восстановление настроек если они есть
                    if (importData.settings) {
                        if (importData.settings.mmToPixels) setMmToPixels(importData.settings.mmToPixels);
                        if (importData.settings.snapToGrid !== undefined) setSnapToGrid(importData.settings.snapToGrid);
                        if (importData.settings.showGrid !== undefined) setShowGrid(importData.settings.showGrid);
                    }

                    alert('Schema imported successfully!');
                } else {
                    alert('Invalid file format');
                }
            } catch (error) {
                console.error('Import error:', error);
                alert('Error importing file');
            }
        };
        reader.readAsText(file);
    }, [saveToHistory]);

    // Поворот выделенного компонента
    const handleRotateSelected = useCallback(() => {
        if (selectedComponentId) {
            setComponents(prev => {
                const newComponents = prev.map(comp => {
                    if (comp.id === selectedComponentId) {
                        const newRotation = ((comp.rotation || 0) + 90) % 360;
                        return { ...comp, rotation: newRotation };
                    }
                    return comp;
                });
                saveToHistory(newComponents);
                return newComponents;
            });
        }
    }, [selectedComponentId, saveToHistory]);

    // Обработчик клавиш
    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Delete key
            if ((e.key === 'Delete' || e.key === 'Del') && selectedComponentId) {
                handleDeleteSelected();
            }
            // Ctrl+Z for Undo
            if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
                e.preventDefault();
                handleUndo();
            }
            // Ctrl+Y or Ctrl+Shift+Z for Redo
            if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) {
                e.preventDefault();
                handleRedo();
            }
            // W for wire mode
            if (e.key === 'w' || e.key === 'W') {
                if (document.activeElement?.tagName !== 'INPUT') {
                    setWireMode(prev => !prev);
                }
            }
            // Space or R for rotate
            if ((e.key === ' ' || e.key === 'r' || e.key === 'R') && selectedComponentId) {
                e.preventDefault();
                handleRotateSelected();
            }
            // Escape to cancel wire mode
            if (e.key === 'Escape') {
                setWireMode(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedComponentId, handleDeleteSelected, handleUndo, handleRedo, handleRotateSelected]);

    // Подсчет статистики компонентов
    const componentStats = {
        total: components.length,
        resistors: components.filter(c => c.type === 'resistor').length,
        capacitors: components.filter(c => c.type === 'capacitor').length,
        sources: components.filter(c => c.type === 'powerSupply').length,
    };

    return (
        <DndProvider backend={HTML5Backend}>
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100vh',
                backgroundColor: '#f0f2f5'
            }}>
                {/* Верхняя панель инструментов */}
                <div style={{
                    backgroundColor: 'white',
                    borderBottom: '1px solid #ddd',
                    padding: '8px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    flexWrap: 'wrap',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.1)'
                }}>
                    <div style={{ fontWeight: 'bold', fontSize: '18px', color: '#4caf50' }}>
                        Circuit Simulator
                    </div>

                    <div style={{ flex: 1 }} />

                    {/* Статистика */}
                    <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
                        <span>📊 Total: {componentStats.total}</span>
                        <span>🔌 R: {componentStats.resistors}</span>
                        <span>⚡ C: {componentStats.capacitors}</span>
                        <span>🔋 V: {componentStats.sources}</span>
                        <span>〰️ Wires: {wires.length}</span>
                    </div>

                    {/* Настройки сетки */}
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <label style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                                type="checkbox"
                                checked={showGrid}
                                onChange={(e) => setShowGrid(e.target.checked)}
                            />
                            Show Grid
                        </label>
                        <label style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                                type="checkbox"
                                checked={snapToGrid}
                                onChange={(e) => setSnapToGrid(e.target.checked)}
                            />
                            Snap to Grid
                        </label>
                    </div>

                    {/* Масштаб */}
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px' }}>🔍 {Math.round(zoom * 100)}%</span>
                        <button
                            onClick={() => setZoom(prev => Math.max(0.5, prev - 0.1))}
                            style={buttonSmallStyle}
                        >
                            -
                        </button>
                        <button
                            onClick={() => setZoom(prev => Math.min(3, prev + 0.1))}
                            style={buttonSmallStyle}
                        >
                            +
                        </button>
                        <button
                            onClick={() => setZoom(1)}
                            style={buttonSmallStyle}
                        >
                            Reset
                        </button>
                    </div>

                    {/* Режим рисования проводов */}
                    <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                            onClick={() => setWireMode(!wireMode)}
                            style={{
                                ...buttonSmallStyle,
                                backgroundColor: wireMode ? '#4caf50' : '#f0f0f0',
                                color: wireMode ? 'white' : '#333'
                            }}
                            title="Wire Mode (W)"
                        >
                            🔗 Wire
                        </button>
                    </div>

                    {/* Кнопки действий */}
                    <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                            onClick={handleUndo}
                            disabled={historyIndex === 0}
                            style={{ ...buttonSmallStyle, opacity: historyIndex === 0 ? 0.5 : 1 }}
                            title="Undo (Ctrl+Z)"
                        >
                            ↩️ Undo
                        </button>
                        <button
                            onClick={handleRedo}
                            disabled={historyIndex === history.length - 1}
                            style={{ ...buttonSmallStyle, opacity: historyIndex === history.length - 1 ? 0.5 : 1 }}
                            title="Redo (Ctrl+Y)"
                        >
                            ↪️ Redo
                        </button>
                        <button
                            onClick={handleDeleteSelected}
                            disabled={!selectedComponentId}
                            style={{ ...buttonSmallStyle, backgroundColor: '#dc3545', color: 'white', opacity: !selectedComponentId ? 0.5 : 1 }}
                            title="Delete selected (Delete)"
                        >
                            🗑️ Delete
                        </button>
                        <button
                            onClick={() => setWires([])}
                            disabled={wires.length === 0}
                            style={{ ...buttonSmallStyle, backgroundColor: '#dc3545', color: 'white', opacity: wires.length === 0 ? 0.5 : 1 }}
                            title="Delete all wires"
                        >
                            🔌 Clear Wires
                        </button>
                        <button
                            onClick={handleClear}
                            style={buttonSmallStyle}
                            title="Clear all"
                        >
                            🧹 Clear
                        </button>
                        <label style={buttonSmallStyle as React.CSSProperties}>
                            📂 Import
                            <input
                                type="file"
                                accept=".json"
                                onChange={handleImport}
                                style={{ display: 'none' }}
                            />
                        </label>
                        <button
                            onClick={handleExport}
                            style={buttonSmallStyle}
                            title="Export to JSON"
                        >
                            💾 Export
                        </button>
                    </div>
                </div>

                {/* Основное содержимое */}
                <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                    {/* Левая панель с компонентами */}
                    <ComponentLibrary />

                    {/* Центральное поле с canvas */}
                    <div style={{ flex: 1, padding: '8px', minWidth: 0 }}>
                        <CanvasField
                            components={components}
                            wires={wires}
                            onComponentDrop={handleComponentDrop}
                            onComponentMove={handleComponentMove}
                            onComponentsMove={handleComponentsMove}
                            onComponentSelect={handleComponentSelect}
                            onComponentsSelect={handleComponentsSelect}
                            onWireCreate={handleWireCreate}
                            onWireDelete={handleWireDelete}
                            selectedComponentIds={selectedComponentIds}
                            selectedComponentId={selectedComponentId}
                            mmToPixels={mmToPixels}
                            snapToGrid={snapToGrid}
                            showGrid={showGrid}
                            zoom={zoom}
                            wireMode={wireMode}
                        />
                    </div>

                    {/* Правая панель свойств (опционально) */}
                    {selectedComponentId && (
                        <div style={{
                            width: '260px',
                            backgroundColor: 'white',
                            borderLeft: '1px solid #ddd',
                            padding: '16px',
                            overflowY: 'auto'
                        }}>
                            <h4 style={{ marginTop: 0, marginBottom: '16px' }}>Properties</h4>
                            {(() => {
                                const selected = components.find(c => c.id === selectedComponentId);
                                if (!selected) return <div>Component not found</div>;

                                return (
                                    <div>
                                        <div style={{ marginBottom: '12px' }}>
                                            <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '4px' }}>
                                                Type
                                            </label>
                                            <div style={{ fontWeight: 'bold' }}>{selected.type}</div>
                                        </div>

                                        <div style={{ marginBottom: '12px' }}>
                                            <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '4px' }}>
                                                Label
                                            </label>
                                            <input
                                                type="text"
                                                value={selected.label}
                                                onChange={(e) => {
                                                    setComponents(prev => prev.map(comp =>
                                                        comp.id === selected.id ? { ...comp, label: e.target.value } : comp
                                                    ));
                                                }}
                                                style={{
                                                    width: '100%',
                                                    padding: '4px 8px',
                                                    border: '1px solid #ddd',
                                                    borderRadius: '4px',
                                                    fontSize: '12px'
                                                }}
                                            />
                                        </div>

                                        {selected.value !== undefined && (
                                            <div style={{ marginBottom: '12px' }}>
                                                <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '4px' }}>
                                                    Value
                                                </label>
                                                <input
                                                    type="text"
                                                    value={selected.value}
                                                    onChange={(e) => {
                                                        setComponents(prev => prev.map(comp =>
                                                            comp.id === selected.id ? { ...comp, value: e.target.value } : comp
                                                        ));
                                                    }}
                                                    style={{
                                                        width: '100%',
                                                        padding: '4px 8px',
                                                        border: '1px solid #ddd',
                                                        borderRadius: '4px',
                                                        fontSize: '12px'
                                                    }}
                                                />
                                            </div>
                                        )}

                                        <div style={{ marginBottom: '12px' }}>
                                            <label style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '4px' }}>
                                                Position
                                            </label>
                                            <div style={{ fontSize: '12px' }}>
                                                X: {Math.round(selected.x)} mm, Y: {Math.round(selected.y)} mm
                                            </div>
                                        </div>

                                        <button
                                            onClick={() => handleDeleteSelected()}
                                            style={{
                                                width: '100%',
                                                padding: '6px',
                                                backgroundColor: '#dc3545',
                                                color: 'white',
                                                border: 'none',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '12px',
                                                marginTop: '8px'
                                            }}
                                        >
                                            Delete Component
                                        </button>
                                    </div>
                                );
                            })()}
                        </div>
                    )}
                </div>

                {/* Нижняя панель статуса */}
                <div style={{
                    backgroundColor: '#f8f9fa',
                    borderTop: '1px solid #ddd',
                    padding: '4px 16px',
                    fontSize: '11px',
                    color: '#666',
                    display: 'flex',
                    justifyContent: 'space-between'
                }}>
                    <div>💡 Tip: Drag components from left panel to canvas | Press Delete to remove selected component | Ctrl+Z to undo</div>
                    <div>🎯 Selected: {selectedComponentId ? components.find(c => c.id === selectedComponentId)?.label || selectedComponentId.slice(0, 8) : 'None'}</div>
                </div>
            </div>
        </DndProvider>
    );
}

// Стили для маленьких кнопок
const buttonSmallStyle: React.CSSProperties = {
    padding: '4px 8px',
    fontSize: '12px',
    cursor: 'pointer',
    backgroundColor: '#f0f0f0',
    border: '1px solid #ccc',
    borderRadius: '4px',
    transition: 'all 0.2s ease',
    color: '#333',
};

export default App;