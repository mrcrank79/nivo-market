window.desk={
  top:()=>window.scrollTo(0,0),
  csv:(name, text)=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));
    a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
};
