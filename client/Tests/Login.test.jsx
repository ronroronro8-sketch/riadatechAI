import React from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import '@testing-library/jest-dom';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {MemoryRouter} from 'react-router-dom';
import Login from '../src/Components/Login';
afterEach(cleanup);
function mount(locale='ar') {const store=configureStore({reducer:{auth:()=>({authChecked:true,isAuthenticated:false})}});return render(<Provider store={store}><MemoryRouter><Login locale={locale}/></MemoryRouter></Provider>);}
it('real login rejects empty required fields',()=>{mount();fireEvent.click(screen.getByRole('button',{name:'تسجيل الدخول'}));expect(screen.getByText('البريد الإلكتروني مطلوب.')).toBeInTheDocument();expect(screen.getByText('كلمة المرور مطلوبة.')).toBeInTheDocument();});
it('real login rejects invalid email',()=>{mount();fireEvent.change(screen.getByLabelText('البريد الإلكتروني'),{target:{value:'bad-email'}});fireEvent.click(screen.getByRole('button',{name:'تسجيل الدخول'}));expect(screen.getByText('يرجى إدخال بريد إلكتروني صحيح.')).toBeInTheDocument();});
