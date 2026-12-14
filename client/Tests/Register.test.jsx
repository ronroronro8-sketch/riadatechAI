import React from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import '@testing-library/jest-dom';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {MemoryRouter} from 'react-router-dom';
import Register from '../src/Components/Register';
afterEach(cleanup);
function mount(){const store=configureStore({reducer:{auth:()=>({authChecked:true,isAuthenticated:false})}});return render(<Provider store={store}><MemoryRouter><Register/></MemoryRouter></Provider>);}
it('real registration rejects an empty form',()=>{mount();fireEvent.click(screen.getByRole('button',{name:'إنشاء الحساب'}));expect(screen.getByText('الاسم الكامل مطلوب.')).toBeInTheDocument();expect(screen.getByText('البريد الإلكتروني مطلوب.')).toBeInTheDocument();});
it('real registration rejects a short password',()=>{mount();fireEvent.change(screen.getByLabelText('كلمة المرور'),{target:{value:'123'}});fireEvent.click(screen.getByRole('button',{name:'إنشاء الحساب'}));expect(screen.getByText(/8 أحرف على الأقل/)).toBeInTheDocument();});
