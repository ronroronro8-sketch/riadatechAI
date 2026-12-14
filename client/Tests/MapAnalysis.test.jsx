import React from 'react';
import {it,expect,vi,afterEach,beforeEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import '@testing-library/jest-dom';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {MemoryRouter} from 'react-router-dom';
import MapAnalysis from '../src/Components/MapAnalysis';
vi.mock('../src/Components/LocalMap',()=>({default:()=>null}));
beforeEach(()=>{vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({records:[],recommendations:[]})})));});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
function mount(){const store=configureStore({reducer:{auth:()=>({user:null,authChecked:true})}});return render(<Provider store={store}><MemoryRouter><MapAnalysis/></MemoryRouter></Provider>);}
it('real map form enforces a nonnegative budget',()=>{mount();const budget=screen.getByLabelText('الميزانية التقديرية');fireEvent.change(budget,{target:{value:'-1'}});expect(budget.checkValidity()).toBe(false);fireEvent.change(budget,{target:{value:'15000'}});expect(budget.checkValidity()).toBe(true);});
it('real map form supports changing the selected city',()=>{mount();const city=screen.getByLabelText('المدينة');fireEvent.change(city,{target:{value:'Muscat'}});expect(city.value).toBe('Muscat');});
