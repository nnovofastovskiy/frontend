// ItemTypes.ts

// Определение типов перетаскиваемых элементов
export const ItemTypes = {
    COMPONENT: 'component',
    WIRE: 'wire',
    NODE: 'node',
} as const;

// Тип для компонента схемы
export interface ComponentItem {
    type: string;
    label: string;
    defaultValues?: {
        value?: string | number;
        unit?: string;
        tolerance?: number;
    };
    icon?: string;
    category?: string;
}

// Тип для провода
export interface WireItem {
    from: string;
    to: string;
    color?: string;
    width?: number;
}

// Тип для узла соединения
export interface NodeItem {
    id: string;
    x: number;
    y: number;
    connections: string[];
}

// Предопределенные типы компонентов для drag-and-drop
export const ComponentTypes = {
    RESISTOR: {
        type: 'resistor',
        label: 'R',
        defaultValues: {
            value: 1000,
            unit: 'Ω',
            tolerance: 5,
        },
        category: 'passive',
    },
    CAPACITOR: {
        type: 'capacitor',
        label: 'C',
        defaultValues: {
            value: 10,
            unit: 'µF',
            tolerance: 10,
        },
        category: 'passive',
    },
    INDUCTOR: {
        type: 'inductor',
        label: 'L',
        defaultValues: {
            value: 100,
            unit: 'mH',
            tolerance: 10,
        },
        category: 'passive',
    },
    VOLTAGE_SOURCE: {
        type: 'voltageSource',
        label: 'V',
        defaultValues: {
            value: 5,
            unit: 'V',
        },
        category: 'source',
    },
    CURRENT_SOURCE: {
        type: 'currentSource',
        label: 'I',
        defaultValues: {
            value: 1,
            unit: 'A',
        },
        category: 'source',
    },
    GROUND: {
        type: 'ground',
        label: 'GND',
        defaultValues: {},
        category: 'source',
    },
    DIODE: {
        type: 'diode',
        label: 'D',
        defaultValues: {
            value: 0.7,
            unit: 'V',
        },
        category: 'semiconductor',
    },
    TRANSISTOR_NPN: {
        type: 'transistorNPN',
        label: 'Q',
        defaultValues: {
            beta: 100,
        },
        category: 'semiconductor',
    },
    TRANSISTOR_PNP: {
        type: 'transistorPNP',
        label: 'Q',
        defaultValues: {
            beta: 100,
        },
        category: 'semiconductor',
    },
    OP_AMP: {
        type: 'opAmp',
        label: 'U',
        defaultValues: {
            model: 'LM358',
        },
        category: 'integrated',
    },
    LED: {
        type: 'led',
        label: 'LED',
        defaultValues: {
            voltage: 2,
            current: 20,
            unit: 'mA',
        },
        category: 'semiconductor',
    },
    SWITCH: {
        type: 'switch',
        label: 'SW',
        defaultValues: {
            state: false,
        },
        category: 'mechanical',
    },
    IC_555: {
        type: 'ic555',
        label: 'IC555',
        defaultValues: {
            model: 'NE555',
        },
        category: 'integrated',
    },
    POTENTIOMETER: {
        type: 'potentiometer',
        label: 'RV',
        defaultValues: {
            value: 10000,
            unit: 'Ω',
        },
        category: 'passive',
    },
} as const;

// Тип для категорий компонентов
export const Categories = {
    PASSIVE: 'passive',
    SOURCE: 'source',
    SEMICONDUCTOR: 'semiconductor',
    INTEGRATED: 'integrated',
    MECHANICAL: 'mechanical',
    MEASUREMENT: 'measurement',
} as const;

// Вспомогательная функция для получения всех компонентов
export const getAllComponents = () => {
    return Object.values(ComponentTypes);
};

// Вспомогательная функция для получения компонентов по категории
export const getComponentsByCategory = (category: string) => {
    return Object.values(ComponentTypes).filter(comp => comp.category === category);
};

// Тип для драг-н-дроп результата
export interface DragDropResult {
    type: string;
    label: string;
    defaultValues: any;
    dropPosition: { x: number; y: number };
}

// Тип для коллекции компонентов в библиотеке
export interface ComponentLibrary {
    id: string;
    name: string;
    components: typeof ComponentTypes[keyof typeof ComponentTypes][];
}