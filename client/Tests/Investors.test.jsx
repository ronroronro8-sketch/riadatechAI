import React from 'react';
import {it, expect, vi, afterEach} from 'vitest';
import {render, screen, fireEvent, cleanup} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import Investors from '../src/Components/Investors';

afterEach(()=>{cleanup();vi.unstubAllGlobals()});
it('switches the investment hub and keeps the form while switching back',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({authenticated:false})})));
  const view=locale=><MemoryRouter initialEntries={['/investors']}><Investors locale={locale}/></MemoryRouter>;
  const {rerender}=render(view('ar'));
  screen.getByText('انضم كمستثمر');
  rerender(view('en'));
  expect(screen.getByRole('main').dir).toBe('ltr');
  fireEvent.click(screen.getByText('Join as an investor'));
  const field=await screen.findByLabelText('Full name');
  fireEvent.change(field,{target:{value:'Test'}});
  expect(screen.getByRole('main').textContent).not.toMatch(/[ء-ي]/);
  rerender(view('ar'));
  expect(screen.getByLabelText('الاسم الكامل').value).toBe('Test');
  expect(screen.getByRole('main').dir).toBe('rtl');
});
