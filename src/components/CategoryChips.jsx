import React from 'react';

export default function CategoryChips({
  categories = [],
  activeCategory,
  onSelectCategory,
  onHaptic
}) {
  const handleClick = (id) => {
    if (onHaptic) onHaptic();
    onSelectCategory(id);
  };

  const list = [
    { id: 'all', name: 'Все' },
    ...(categories.length > 0
      ? categories
      : [
          { id: 'face', name: 'Лицо' },
          { id: 'lips', name: 'Губы' },
          { id: 'care', name: 'Уход' },
          { id: 'sets', name: 'Наборы' },
          { id: 'body', name: 'Тело' },
          { id: 'hair', name: 'Волосы' }
        ])
  ];

  return (
    <div className="w-full overflow-x-auto no-scrollbar py-2.5 px-4">
      <div className="flex items-center space-x-2 min-w-max max-w-md mx-auto">
        {list.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => handleClick(cat.id)}
              className={`px-4 py-1.5 rounded-full text-[14px] font-medium transition-all duration-200 active:scale-95 ${
                isActive
                  ? 'bg-[#CFCBC2] text-[#1A1A1A] shadow-inner font-semibold'
                  : 'bg-[#ECE9E1]/80 text-[#2B2927] hover:bg-[#E4E0D6]'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
