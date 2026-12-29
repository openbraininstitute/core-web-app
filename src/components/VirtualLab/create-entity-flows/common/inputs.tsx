import { Input as AInput, Select as ASelect, type SelectProps } from 'antd';

import { cn } from '@/utils/css-class';

import type { TextAreaProps } from 'antd/lib/input/TextArea';

const { TextArea: ATextArea } = AInput;

export function TextArea({ placeholder, rows = 4, className, ...props }: TextAreaProps) {
  return (
    <ATextArea
      rows={rows}
      placeholder={placeholder}
      className={cn(
        'rounded-none border-0 border-b border-gray-300 p-3 focus:ring-0',
        'focus:border-primary-8 placeholder:text-gray-400 hover:border-gray-400 focus:border-b-2',
        '[&.ant-input-status-error]:border-0! [&.ant-input-status-error]:border-b-2! [&.ant-input-status-error]:border-pink-700!',
        className
      )}
      {...props}
    />
  );
}

export function Select({ options, value, onChange, className, ...props }: SelectProps) {
  return (
    <ASelect
      className={cn(
        'border-primary-8 min-w-36 border-0 border-b ring-0 focus:border-b-2! [&.ant-select-focused]:border-b-2',
        'shadow-none ring-0 [&.ant-select-focused_.ant-select-selector]:ring-0!',
        '[&_.ant-select-selector]:border-0! focus:[&_.ant-select-selector]:ring-0!',
        'placeholder:text-gray-400 hover:border-gray-400',
        className
      )}
      classNames={{ popup: { root: 'rounded-none shadow-md' } }}
      placeholder="select virtual lab"
      options={options}
      value={value}
      onChange={onChange}
      {...props}
    />
  );
}
