import React from 'react';
export function Button({ className = '', children, ...props }) {
  return <button className={`px-3 py-2 rounded border ${className}`} {...props}>{children}</button>
}
