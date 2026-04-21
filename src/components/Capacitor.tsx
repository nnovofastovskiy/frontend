// components/Capacitor.tsx - исправленная версия
import React from 'react';
import { useDrag } from 'react-dnd';
import { ItemTypes } from './ItemTypes';

interface CapacitorProps {
    value?: number;
    unit?: string;
    voltage?: number;
    tolerance?: number;
    type?: 'ceramic' | 'electrolytic' | 'film';
    showValue?: boolean;
}

const Capacitor: React.FC<CapacitorProps> = ({
    value = 10,
    unit = 'µF',
    voltage = 25,
    tolerance = 10,
    type = 'ceramic',
    showValue = true
}) => {
    const [{ isDragging }, drag] = useDrag(() => ({
        type: ItemTypes.COMPONENT,
        item: {
            type: 'capacitor',
            label: 'C',
            defaultValues: { value, unit, voltage, tolerance, type }
        },
        collect: (monitor) => ({
            isDragging: !!monitor.isDragging(),
        }),
    }));

    const formatValue = () => {
        if (value >= 1000000) return `${value / 1000000}M${unit}`;
        if (value >= 1000) return `${value / 1000}k${unit}`;
        if (unit === 'pF' && value >= 1000) return `${value / 1000}nF`;
        return `${value}${unit}`;
    };

    const renderCapacitorSVG = () => {
        if (type === 'electrolytic') {
            return (
                <svg width="60" height="40" viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg">
                    <line x1="0" y1="20" x2="15" y2="20" stroke="#333" strokeWidth="2" />
                    <line x1="45" y1="20" x2="60" y2="20" stroke="#333" strokeWidth="2" />
                    <circle cx="30" cy="20" r="14" fill="#e0e0e0" stroke="#333" strokeWidth="2" />
                    <text x="30" y="16" textAnchor="middle" fontSize="10" fill="#333" fontWeight="bold">+</text>
                    <line x1="30" y1="20" x2="38" y2="20" stroke="#333" strokeWidth="1.5" />
                    {showValue && (
                        <text x="30" y="35" textAnchor="middle" fontSize="7" fill="#666">
                            {formatValue()}
                        </text>
                    )}
                </svg>
            );
        }

        return (
            <svg width="60" height="40" viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg">
                <line x1="0" y1="20" x2="18" y2="20" stroke="#333" strokeWidth="2" />
                <line x1="42" y1="20" x2="60" y2="20" stroke="#333" strokeWidth="2" />
                <line x1="18" y1="8" x2="18" y2="32" stroke="#333" strokeWidth="3" />
                <line x1="42" y1="8" x2="42" y2="32" stroke="#333" strokeWidth="3" />
                {type === 'film' && (
                    <rect x="18" y="10" width="24" height="20" fill="#f5f5dc" stroke="#333" strokeWidth="1.5" rx="2" />
                )}
                {showValue && (
                    <text x="30" y="37" textAnchor="middle" fontSize="7" fill="#666">
                        {formatValue()}
                    </text>
                )}
            </svg>
        );
    };

    return (
        <div
            ref={(node) => {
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
            {renderCapacitorSVG()}
            <div style={{ fontSize: '12px', marginTop: '5px', fontWeight: 'bold' }}>
                Capacitor
            </div>
            <div style={{ fontSize: '10px', color: '#666' }}>
                {formatValue()} | {voltage}V | ±{tolerance}%
            </div>
        </div>
    );
};

export default Capacitor;