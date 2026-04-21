// components/Resistor.tsx - исправленная версия
import React from 'react';
import { useDrag } from 'react-dnd';
import { ItemTypes } from './ItemTypes';

interface ResistorProps {
    value?: number;
    unit?: string;
    power?: number;
    tolerance?: number;
    showValue?: boolean;
}

const Resistor: React.FC<ResistorProps> = ({
    value = 1000,
    unit = 'Ω',
    power = 0.25,
    tolerance = 5,
    showValue = true
}) => {
    const [{ isDragging }, drag] = useDrag(() => ({
        type: ItemTypes.COMPONENT,
        item: {
            type: 'resistor',
            label: 'R',
            defaultValues: { value, unit, power, tolerance }
        },
        collect: (monitor) => ({
            isDragging: !!monitor.isDragging(),
        }),
    }));

    const formatValue = () => {
        if (value >= 1000000) return `${value / 1000000}M${unit}`;
        if (value >= 1000) return `${value / 1000}k${unit}`;
        return `${value}${unit}`;
    };

    return (
        <div
            ref={(node) => {
                // Применяем drag ref к div элементу
                drag(node);
            }}
            style={{
                opacity: isDragging ? 0.5 : 1,
                cursor: 'move',
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '10px',
                margin: '5px',
                border: '1px solid #ddd',
                borderRadius: '8px',
                backgroundColor: 'white',
                transition: 'all 0.2s ease',
                userSelect: 'none',
                minWidth: '80px',
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#f5f5f5';
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'white';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
            }}
        >
            <svg width="60" height="40" viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg">
                <line x1="0" y1="20" x2="10" y2="20" stroke="#333" strokeWidth="2" />
                <line x1="50" y1="20" x2="60" y2="20" stroke="#333" strokeWidth="2" />
                <polyline points="10,20 14,10 18,30 22,10 26,30 30,10 34,30 38,10 42,30 46,10 50,20" fill="none" stroke="#333" strokeWidth="2" strokeLinejoin="round" />
                {showValue && (
                    <text x="30" y="38" textAnchor="middle" fontSize="8" fill="#666">
                        {formatValue()}
                    </text>
                )}
            </svg>
            <div style={{ fontSize: '12px', marginTop: '5px', fontWeight: 'bold' }}>
                Resistor
            </div>
            <div style={{ fontSize: '10px', color: '#666' }}>
                {formatValue()} | {power}W | ±{tolerance}%
            </div>
        </div>
    );
};

export default Resistor;