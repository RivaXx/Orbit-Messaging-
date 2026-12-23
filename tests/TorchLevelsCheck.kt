package com.orbit.messenger

// Compile alongside TorchLevels.kt, then run TorchLevelsCheckKt on a JVM.
private class Phone(max:Int=5,saved:Int=3){
    var actual=0
    var fail=0
    var stuck=false
    var savedLevel=0
    var readError=false
    var notice:String?=null
    var displayed=0
    val requests=mutableListOf<Int>()
    val queue=mutableListOf<()->Unit>()
    val torch=TorchLevels(max,saved,
        write={n->
            requests.add(n)
            if(fail>0){fail--;error("Camera busy")}
            if(!stuck||n==0)actual=n
        },
        read={if(readError)error("unavailable") else actual},
        remember={savedLevel=it},
        show={n,msg->displayed=n;notice=msg},
        schedule={_,run->queue.add(run)},cancel={queue.clear()})
    fun settle(){
        var count=0
        while(queue.isNotEmpty()){check(++count<=4);queue.removeAt(0)()}
    }
    fun open(){torch.mode(false,true);settle()}
}
fun main(){
    for(start in listOf(20f,70f,139f,215f,260f)){
        val phone=Phone()
        phone.torch.mode(false,true)
        for(y in listOf(0f,278f,start)){
            phone.torch.drag(swipeLevel(.5f,start,y,278f,104f))
            phone.torch.flush()
            phone.settle()
            check(phone.actual==when(y){0f->5;278f->1;else->3})
        }
        check(0 !in phone.requests)
    }

    for(max in listOf(2,3,5,10,100,255)){
        val phone=Phone(max,max)
        phone.open()
        with(phone){
            for(n in max downTo 1){
                torch.drag((n-1f)/(max-1))
                torch.flush()
                settle()
                check(actual==n&&displayed==n&&savedLevel==n)
            }
            torch.step(-1);settle()
            check(actual==1&&0 !in requests)
            torch.power();settle();check(actual==0)
            torch.power();settle();check(actual==1)
        }
    }
    with(Phone()){
        open()
        repeat(300){torch.choose(1+it%5)}
        torch.changed()
        check(requests==listOf(3)&&displayed==5)
        torch.flush();settle()
        check(actual==5&&requests==listOf(3,5))
        fail=1
        torch.choose(2);settle()
        check(actual==2&&savedLevel==2&&notice==null)
        fail=2
        torch.choose(1);settle()
        check(notice!=null&&actual==2&&torch.maximum==5)
        torch.choose(4);settle();check(actual==4)
        stuck=true
        torch.choose(1);settle()
        check(notice=="Requested 1 · phone reports 4 of 5"&&savedLevel==4)
        readError=true
        torch.choose(5);settle()
        check(notice!!.contains("didn’t confirm"))
        torch.choose(2);torch.flush()
        val old=queue.single()
        torch.power();old();settle();check(actual==0&&displayed==0)
        torch.changed();check(displayed==0)
        torch.choose(3);torch.detach();check(queue.isEmpty())
    }
    with(Phone(1)){
        open();torch.drag(0f);settle();check(actual==1)
        torch.power();check(actual==0)
    }
    println("PASS 375 levels, power isolation, coalescing, transient errors, driver mismatch and stale callbacks")
}
