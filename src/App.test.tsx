import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

test('renders the note page and burn button', () => {
  render(<App />);
  expect(screen.getByRole('textbox', { name: /your note/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /burn it away/i })).toBeDisabled();
});

test('burn button enables once something is written', () => {
  render(<App />);
  fireEvent.change(screen.getByRole('textbox', { name: /your note/i }), {
    target: { value: 'today was heavy' },
  });
  expect(screen.getByRole('button', { name: /burn it away/i })).toBeEnabled();
});
