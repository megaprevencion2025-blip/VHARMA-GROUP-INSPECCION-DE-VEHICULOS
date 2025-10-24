import React from 'react';
export function Card({ className='', ...props }){ return <div className={`bg-white border rounded-xl ${className}`} {...props}/> }
export function CardHeader({ className='', ...props }){ return <div className={`px-4 py-3 border-b ${className}`} {...props}/> }
export function CardTitle({ className='', children }){ return <h2 className={`font-semibold ${className}`}>{children}</h2> }
export function CardContent({ className='', ...props }){ return <div className={`px-4 py-4 ${className}`} {...props}/> }
