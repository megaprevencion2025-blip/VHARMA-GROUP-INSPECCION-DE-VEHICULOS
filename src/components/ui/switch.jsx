import React from 'react';
export function Switch({ checked=false, onCheckedChange }){
  return (
    <button
      aria-pressed={checked}
      onClick={()=>onCheckedChange && onCheckedChange(!checked)}
      className={`w-10 h-6 rounded-full border inline-flex items-center ${checked ? 'bg-green-500' : 'bg-gray-200'}`}
    >
      <span className={`w-5 h-5 bg-white rounded-full transform transition ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
    </button>
  );
}
