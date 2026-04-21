// components/ComponentLibrary.tsx - исправленная версия
import React, { useState } from 'react';
import Resistor from './Resistor';
import Capacitor from './Capacitor';
import PowerSupply from './PowerSupply';

type ComponentCategory = 'all' | 'passive' | 'sources' | 'semiconductors';

const ComponentLibrary: React.FC = () => {
    const [activeCategory, setActiveCategory] = useState<ComponentCategory>('all');

    const categories = [
        { id: 'all', name: 'All Components' },
        { id: 'passive', name: 'Passive' },
        { id: 'sources', name: 'Power Sources' },
        { id: 'semiconductors', name: 'Semiconductors' },
    ];

    return (
        <div style={{
            width: '280px',
            padding: '16px',
            borderRight: '1px solid #e0e0e0',
            backgroundColor: '#fafafa',
            height: '100%',
            overflowY: 'auto'
        }}>
            <h3 style={{ marginTop: 0, marginBottom: '16px' }}>Components Library</h3>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
                {categories.map(cat => (
                    <button
                        key={cat.id}
                        onClick={() => setActiveCategory(cat.id as ComponentCategory)}
                        style={{
                            padding: '6px 12px',
                            backgroundColor: activeCategory === cat.id ? '#4caf50' : 'white',
                            color: activeCategory === cat.id ? 'white' : '#333',
                            border: '1px solid #ddd',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '12px',
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {cat.name}
                    </button>
                ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {(activeCategory === 'all' || activeCategory === 'passive') && (
                    <>
                        <Resistor value={1000} power={0.25} tolerance={5} />
                        <Resistor value={10000} power={0.5} tolerance={1} />
                        <Resistor value={470} power={0.25} tolerance={5} />
                        <Capacitor value={10} unit="µF" voltage={25} type="electrolytic" />
                        <Capacitor value={100} unit="nF" voltage={50} type="ceramic" />
                        <Capacitor value={1} unit="µF" voltage={16} type="film" />
                    </>
                )}

                {(activeCategory === 'all' || activeCategory === 'sources') && (
                    <>
                        <PowerSupply voltage={5} current={2} type="dc" />
                        <PowerSupply voltage={12} current={1} type="dc" />
                        <PowerSupply voltage={9} current={0.5} type="battery" />
                        <PowerSupply voltage={24} current={1} type="ac" />
                    </>
                )}

                {(activeCategory === 'all' || activeCategory === 'semiconductors') && (
                    <div style={{
                        padding: '20px',
                        textAlign: 'center',
                        color: '#999',
                        fontStyle: 'italic'
                    }}>
                        More components coming soon...
                    </div>
                )}
            </div>
        </div>
    );
};

export default ComponentLibrary;