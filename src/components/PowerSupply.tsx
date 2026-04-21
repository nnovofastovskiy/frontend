// components/PowerSupply.tsx - исправленная версия
import React from 'react';
import { useDrag } from 'react-dnd';
import { ItemTypes } from './ItemTypes';

interface PowerSupplyProps {
    voltage?: number;
    current?: number;
    power?: number;
    type?: 'dc' | 'ac' | 'battery';
    showValue?: boolean;
}

const PowerSupply: React.FC<PowerSupplyProps> = ({
    voltage = 5,
    current = 1,
    power = 5,
    type = 'dc',
    showValue = true
}) => {
    const [{ isDragging }, drag] = useDrag(() => ({
        type: ItemTypes.COMPONENT,
        item: {
            type: 'powerSupply',
            label: type === 'battery' ? 'BT' : (type === 'ac' ? 'AC' : 'V'),
            defaultValues: { voltage, current, power, type }
        },
        collect: (monitor) => ({
            isDragging: !!monitor.isDragging(),
        }),
    }));

    const renderPowerSupplySVG = () => {
        if (type === 'ac') {
            return (
                <svg width="60" height="40" viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg">
                    <line x1="0" y1="20" x2="12" y2="20" stroke="#333" strokeWidth="2" />
                    <line x1="48" y1="20" x2="60" y2="20" stroke="#333" strokeWidth="2" />
                    <circle cx="30" cy="20" r="16" fill="#fff" stroke="#333" strokeWidth="2" />
                    <path d="M 20 20 Q 23 14 26 20 T 32 20 T 38 20" fill="none" stroke="#333" strokeWidth="2" />
                    {showValue && (
                        <text x="30" y="38" textAnchor="middle" fontSize="6" fill="#666">
                            {voltage}V
                        </text>
                    )}
                </svg>
            );
        }

        return (
            <svg width="60" height="40" viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg">
                <line x1="0" y1="20" x2="12" y2="20" stroke="#333" strokeWidth="2" />
                <line x1="48" y1="20" x2="60" y2="20" stroke="#333" strokeWidth="2" />
                <line x1="30" y1="4" x2="30" y2="12" stroke="#333" strokeWidth="2" />
                <line x1="30" y1="28" x2="30" y2="36" stroke="#333" strokeWidth="2" />
                <circle cx="30" cy="20" r="14" fill="#fff" stroke="#333" strokeWidth="2" />
                <text x="26" y="24" textAnchor="middle" fontSize="12" fill="#333" fontWeight="bold">+</text>
                <text x="36" y="24" textAnchor="middle" fontSize="12" fill="#333" fontWeight="bold">-</text>
                {showValue && (
                    <text x="30" y="38" textAnchor="middle" fontSize="6" fill="#666">
                        {voltage}V
                    </text>
                )}
            </svg>
        );
    };

    const getTypeName = () => {
        switch (type) {
            case 'battery': return 'Battery';
            case 'ac': return 'AC Power Supply';
            default: return 'DC Power Supply';
        }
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
            {renderPowerSupplySVG()}
            <div style={{ fontSize: '12px', marginTop: '5px', fontWeight: 'bold' }}>
                {getTypeName()}
            </div>
            <div style={{ fontSize: '10px', color: '#666' }}>
                {voltage}V | {current}A | {power}W
            </div>
        </div>
    );
};

export default PowerSupply;